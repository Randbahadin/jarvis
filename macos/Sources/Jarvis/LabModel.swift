#if os(macOS)
import Foundation
import JarvisCore

@MainActor
final class LabModel: ObservableObject {
    @Published var memory: Memory
    @Published var phase: Phase = .idle
    @Published var draft = ""
    @Published var interim = ""
    @Published var statusError: String?
    @Published var localModel: String?
    @Published var showSettings = false
    @Published var showDesk = false

    let speech = SpeechService()
    private var busy = false
    private var lastCheck = Date()
    private var timer: Timer?

    init() {
        memory = MemoryStore.load()
        speech.onStart = { [weak self] in self?.phase = .speaking }
        speech.onEnd = { [weak self] in
            if self?.phase == .speaking || self?.phase == .thinking { self?.phase = .idle }
        }
        speech.onPartial = { [weak self] text in self?.interim = text }
        speech.onFinal = { [weak self] text in
            self?.interim = ""
            Task { await self?.submit(text) }
        }
        speech.onHearError = { [weak self] text in
            self?.statusError = text
            self?.phase = .idle
        }
        timer = Timer.scheduledTimer(withTimeInterval: 4, repeats: true) { [weak self] _ in
            Task { @MainActor in self?.announceDue() }
        }
        Task { localModel = await MindClient.localModelName() }
    }

    var youLabel: String {
        let name = memory.profile.name.trimmingCharacters(in: .whitespacesAndNewlines)
        return name.isEmpty ? "You" : name
    }

    var answer: String {
        if let line = memory.turns.last(where: { $0.role == "jarvis" })?.text { return line }
        let who = Brain.address(of: memory.profile)
        if !who.isEmpty { return "The lab is quiet, \(who). Ask for the time, or tell me what to remember." }
        return "Tap the core and tell me your name."
    }

    var currentYou: String? {
        guard let last = memory.turns.last, last.role == "jarvis",
              memory.turns.dropLast().last?.role == "you" else { return nil }
        return memory.turns.dropLast().last?.text
    }

    var earlier: [Turn] {
        guard let last = memory.turns.last, last.role == "jarvis" else { return Array(memory.turns.reversed()) }
        if memory.turns.dropLast().last?.role == "you" { return Array(memory.turns.dropLast(2).reversed()) }
        return Array(memory.turns.dropLast().reversed())
    }

    var status: String {
        switch phase {
        case .listening: return "Listening"
        case .thinking: return "Thinking"
        case .speaking: return "Speaking"
        case .idle: return "Tap to speak"
        }
    }

    func toggleCore() {
        guard phase != .thinking else { return }
        statusError = nil
        if phase == .speaking {
            speech.stopSpeaking()
            phase = .idle
            return
        }
        if speech.listening {
            speech.stopListening()
            phase = .idle
            return
        }
        phase = .listening
        speech.startListening()
    }

    func submitDraft() {
        let text = draft
        draft = ""
        Task { await submit(text) }
    }

    func submit(_ raw: String) async {
        let text = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !text.isEmpty, !busy else { return }
        busy = true
        interim = ""
        statusError = nil
        speech.stopListening()
        speech.stopSpeaking()
        let now = Date()
        let heard = Brain.hear(text, memory: memory, now: now)
        if heard.handled {
            memory = heard.memory.appendingTurns(user: text, say: heard.say, at: now)
            MemoryStore.save(memory)
            speak(heard.say)
            busy = false
            return
        }
        phase = .thinking
        let result = await MindClient.ask(text: text, memory: memory, key: Keychain.read(), now: now)
        let applied = Patches.apply(memory, result.patches, now: Date())
        let spoken = result.say.isEmpty ? applied.line : result.say
        let line = spoken.isEmpty ? "I didn't catch that." : spoken
        memory = applied.memory.appendingTurns(user: text, say: line, at: Date())
        MemoryStore.save(memory)
        speak(line)
        busy = false
    }

    func saveProfile(name: String, honorific: Honorific, speak: Bool, key: String) {
        memory.profile.name = name
        memory.profile.honorific = honorific
        memory.profile.speak = speak
        MemoryStore.save(memory)
        Keychain.save(key)
    }

    func eraseConversation() {
        memory.turns = []
        MemoryStore.save(memory)
    }

    func eraseDesk() {
        memory.facts = []
        memory.notes = []
        memory.reminders = []
        memory.turns = []
        MemoryStore.save(memory)
    }

    func removeFact(_ id: String) {
        memory.facts.removeAll { $0.id == id }
        MemoryStore.save(memory)
    }

    func removeNote(_ id: String) {
        memory.notes.removeAll { $0.id == id }
        MemoryStore.save(memory)
    }

    func finish(_ id: String) {
        memory.reminders = memory.reminders.map { reminder in
            guard reminder.id == id else { return reminder }
            var done = reminder
            done.status = "done"
            return done
        }
        MemoryStore.save(memory)
    }

    private func speak(_ text: String) {
        guard memory.profile.speak else {
            phase = .idle
            return
        }
        speech.speak(text)
    }

    private func announceDue() {
        let now = Date()
        let previous = lastCheck
        lastCheck = now
        let due = memory.reminders.filter { reminder in
            guard reminder.status == "open", !reminder.announced, let at = reminder.dueAt.date else { return false }
            return at > previous && at <= now
        }
        guard !due.isEmpty else { return }
        let line = due.count == 1 ? "It's time. \(due[0].text)." : "It's time. \(due.map(\.text).joined(separator: ". "))."
        let ids = Set(due.map(\.id))
        memory.reminders = memory.reminders.map { reminder in
            guard ids.contains(reminder.id) else { return reminder }
            var announced = reminder
            announced.announced = true
            return announced
        }
        memory = memory.appendingTurns(user: nil, say: line, at: now)
        MemoryStore.save(memory)
        speak(line)
    }
}

enum Phase {
    case idle, listening, thinking, speaking
}
#endif
