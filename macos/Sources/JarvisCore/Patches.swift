import Foundation

public enum MindPatch: Equatable {
    case fact(String)
    case note(String)
    case reminder(String, When)
}

public enum Patches {
    public static func sanitize(_ value: [MindPatch]) -> [MindPatch] {
        Array(value.prefix(3))
    }

    public static func apply(_ memory: Memory, _ patches: [MindPatch], now: Date) -> (memory: Memory, line: String) {
        var next = memory
        var lines: [String] = []
        for patch in patches.prefix(3) {
            switch patch {
            case let .fact(text):
                let stored = next.remembering(tidy(text), now: now)
                if stored != next {
                    next = stored
                    lines.append("I'll remember that. \(stored.facts.first?.text ?? text).")
                }
            case let .note(text):
                let body = capitalize(tidy(text))
                guard !body.isEmpty else { continue }
                next.notes.insert(Note(id: UUID().uuidString, text: body, at: now.iso), at: 0)
                next.notes = Array(next.notes.prefix(80))
                lines.append("Noted. \(body).")
            case let .reminder(text, when):
                let body = tidy(text)
                guard !body.isEmpty else { continue }
                switch Clock.resolve(now, when) {
                case let .ask(ask):
                    lines.append(ask)
                case let .due(due):
                    if next.openReminders.count >= 40 {
                        lines.append("The desk is full of reminders. Clear one first.")
                        continue
                    }
                    next.reminders.append(Reminder(
                        id: UUID().uuidString,
                        text: body,
                        dueAt: due.iso,
                        status: "open",
                        announced: false
                    ))
                    let whenLine: String
                    if case let .relative(minutes) = when {
                        whenLine = minutes % 60 == 0
                            ? (minutes / 60 == 1 ? "in 1 hour" : "in \(minutes / 60) hours")
                            : "in \(minutes) minutes"
                    } else {
                        whenLine = Clock.formatWhen(due, now: now)
                    }
                    lines.append("I'll remind you \(whenLine) to \(body).")
                }
            }
        }
        return (next, lines.joined(separator: " "))
    }
}

private func tidy(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespacesAndNewlines)
        .replacingOccurrences(of: "[.?!]+$", with: "", options: .regularExpression)
        .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
}

private func capitalize(_ text: String) -> String {
    guard let first = text.first else { return "" }
    return first.uppercased() + text.dropFirst()
}
