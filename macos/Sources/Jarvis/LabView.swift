#if os(macOS)
import SwiftUI
import JarvisCore

struct LabView: View {
    @StateObject private var model = LabModel()
    @FocusState private var fieldFocused: Bool

    var body: some View {
        GeometryReader { geo in
            ZStack {
                LabColor.ink.ignoresSafeArea()
                HStack(spacing: 0) {
                    conversation(compact: geo.size.width < 900)
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    if geo.size.width >= 900 {
                        Rectangle().fill(LabColor.line).frame(width: 1)
                        DeskView(model: model)
                            .frame(width: 340)
                    }
                }
            }
        }
        .frame(minWidth: 760, minHeight: 560)
        .preferredColorScheme(.dark)
        .onKeyPress(.space) {
            guard !fieldFocused else { return .ignored }
            model.toggleCore()
            return .handled
        }
        .sheet(isPresented: $model.showSettings) {
            SettingsView(model: model)
        }
        .sheet(isPresented: $model.showDesk) {
            NavigationStack {
                DeskView(model: model)
                    .padding(24)
                    .frame(minWidth: 420, minHeight: 480)
                    .background(LabColor.ink)
                    .navigationTitle("Desk")
            }
        }
    }

    private func conversation(compact: Bool) -> some View {
        VStack(spacing: 22) {
            header
            Spacer(minLength: 12)
            ReactorView(phase: model.phase, action: model.toggleCore)
            VStack(spacing: 6) {
                Text(model.status)
                    .font(.callout)
                    .foregroundStyle(LabColor.paper)
                if !model.interim.isEmpty {
                    Text(model.interim)
                        .font(.callout)
                        .foregroundStyle(LabColor.mist)
                        .lineLimit(2)
                }
                if let statusError = model.statusError {
                    Text(statusError)
                        .font(.callout)
                        .foregroundStyle(Color(red: 0.88, green: 0.48, blue: 0.42))
                        .multilineTextAlignment(.center)
                }
            }
            .frame(minHeight: 64)
            VStack(alignment: .leading, spacing: 8) {
                if let currentYou = model.currentYou {
                    Text(currentYou)
                        .font(.callout)
                        .foregroundStyle(LabColor.mist)
                }
                Text(model.answer)
                    .font(.title3)
                    .foregroundStyle(LabColor.paper)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: 460, alignment: .leading)
            HStack(spacing: 8) {
                TextField("Or type to Jarvis", text: $model.draft)
                    .textFieldStyle(.plain)
                    .focused($fieldFocused)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 10)
                    .background(RoundedRectangle(cornerRadius: 8).stroke(LabColor.line))
                    .onSubmit(model.submitDraft)
                Button("Send", action: model.submitDraft)
                    .disabled(model.phase == .thinking || model.draft.trimmingCharacters(in: .whitespaces).isEmpty)
            }
            .frame(maxWidth: 460)
            if compact {
                Button("Desk") { model.showDesk = true }
            }
            Spacer(minLength: 8)
        }
        .padding(.horizontal, 28)
        .padding(.bottom, 24)
    }

    private var header: some View {
        HStack {
            Text("Jarvis")
                .font(.title3.weight(.medium))
                .foregroundStyle(LabColor.paper)
            Spacer()
            TimelineView(.periodic(from: .now, by: 15)) { context in
                Text(clock(context.date))
                    .font(.callout)
                    .foregroundStyle(LabColor.mist)
                    .monospacedDigit()
            }
            Button {
                model.showSettings = true
            } label: {
                Image(systemName: "gearshape")
            }
            .buttonStyle(.borderless)
            .keyboardShortcut(",", modifiers: .command)
            .accessibilityLabel("Settings")
        }
        .padding(.top, 18)
    }

    private func clock(_ date: Date) -> String {
        let city = TimeZone.current.identifier.split(separator: "/").last?.replacingOccurrences(of: "_", with: " ") ?? ""
        return "\(Clock.formatClock(date)), \(city)"
    }
}

struct DeskView: View {
    @ObservedObject var model: LabModel

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 22) {
                if !model.memory.facts.isEmpty {
                    section("Knows") {
                        ForEach(model.memory.facts) { fact in
                            row(fact.text, button: "Forget") { model.removeFact(fact.id) }
                        }
                    }
                }
                section("Notes") {
                    if model.memory.notes.isEmpty {
                        Text("Nothing written down. Try: note that the spare key is in the drawer.")
                            .foregroundStyle(LabColor.mist)
                    } else {
                        ForEach(model.memory.notes) { note in
                            row(note.text, button: "Remove") { model.removeNote(note.id) }
                        }
                    }
                }
                section("Reminders") {
                    let open = model.memory.openReminders
                    if open.isEmpty {
                        Text("Nothing due. Try: remind me at 3 to call the shop.")
                            .foregroundStyle(LabColor.mist)
                    } else {
                        ForEach(open) { reminder in
                            VStack(alignment: .leading, spacing: 4) {
                                HStack(alignment: .top) {
                                    Text(reminder.text)
                                    Spacer()
                                    Button("Done") { model.finish(reminder.id) }
                                }
                                if let due = reminder.dueAt.date {
                                    Text(Clock.dueLabel(due, now: Date()))
                                        .font(.callout)
                                        .foregroundStyle(due <= Date() ? LabColor.filament : LabColor.mist)
                                }
                            }
                            .padding(.vertical, 8)
                        }
                    }
                }
                if !model.earlier.isEmpty {
                    section("Earlier") {
                        ForEach(model.earlier) { turn in
                            Text("\(turn.role == "you" ? model.youLabel : "Jarvis"). \(turn.text)")
                                .font(.callout)
                        }
                    }
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(22)
        }
        .background(LabColor.ink)
    }

    private func section<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title).font(.body.weight(.medium))
            content()
            Rectangle().fill(LabColor.line).frame(height: 1)
        }
        .foregroundStyle(LabColor.paper)
    }

    private func row(_ text: String, button: String, action: @escaping () -> Void) -> some View {
        HStack(alignment: .top) {
            Text(text)
            Spacer()
            Button(button, action: action)
        }
        .padding(.vertical, 8)
    }
}

struct SettingsView: View {
    @ObservedObject var model: LabModel
    @State private var name = ""
    @State private var honorific: Honorific = .none
    @State private var speak = true
    @State private var key = ""
    @State private var localModel: String?

    var body: some View {
        Form {
            TextField("Name", text: $name)
            Picker("Address you as", selection: $honorific) {
                Text("By name").tag(Honorific.none)
                Text("Sir").tag(Honorific.sir)
                Text("Ma'am").tag(Honorific.maam)
            }
            Toggle("Speak replies", isOn: $speak)
            SecureField("Model key", text: $key)
            Text(localModel == nil
                 ? "Mind: the lab for now. Install Ollama and run ollama pull llama3.2 for offline conversation."
                 : "Mind: \(localModel ?? "") on this Mac, using what he knows, your notes, and your reminders.")
                .font(.callout)
                .foregroundStyle(LabColor.mist)
            Text("Voice: \(SpeechService.voiceName()). This is the British voice on this Mac, and it speaks offline. The film performance is not part of this.")
                .font(.callout)
                .foregroundStyle(LabColor.mist)
            HStack {
                Button("Save") {
                    model.saveProfile(
                        name: name.trimmingCharacters(in: .whitespacesAndNewlines),
                        honorific: honorific,
                        speak: speak,
                        key: key.trimmingCharacters(in: .whitespacesAndNewlines)
                    )
                    model.showSettings = false
                }
                .keyboardShortcut(.defaultAction)
                Button("Erase conversation") { model.eraseConversation() }
                Button("Erase the desk") { model.eraseDesk() }
            }
            Text("Erase the desk removes what he knows, notes, reminders, and the conversation. Your name stays.")
                .font(.callout)
                .foregroundStyle(LabColor.mist)
        }
        .formStyle(.grouped)
        .frame(width: 460)
        .padding(20)
        .onAppear {
            name = model.memory.profile.name
            honorific = model.memory.profile.honorific
            speak = model.memory.profile.speak
            key = Keychain.read()
            Task { localModel = await MindClient.localModelName() }
        }
    }
}
#endif
