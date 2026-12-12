import Foundation

public enum Honorific: String, Codable {
    case none, sir, maam
}

public struct Profile: Codable, Equatable {
    public var name: String
    public var honorific: Honorific
    public var speak: Bool

    public init(name: String = "", honorific: Honorific = .none, speak: Bool = true) {
        self.name = name
        self.honorific = honorific
        self.speak = speak
    }
}

public struct Fact: Codable, Equatable, Identifiable {
    public var id: String
    public var text: String
    public var at: String
}

public struct Note: Codable, Equatable, Identifiable {
    public var id: String
    public var text: String
    public var at: String
}

public struct Reminder: Codable, Equatable, Identifiable {
    public var id: String
    public var text: String
    public var dueAt: String
    public var status: String
    public var announced: Bool
}

public struct Turn: Codable, Equatable, Identifiable {
    public var id: String
    public var role: String
    public var text: String
    public var at: String
}

public struct Memory: Codable, Equatable {
    public var profile: Profile
    public var facts: [Fact]
    public var notes: [Note]
    public var reminders: [Reminder]
    public var turns: [Turn]

    public static let empty = Memory(profile: Profile(), facts: [], notes: [], reminders: [], turns: [])

    public func remembering(_ text: String, now: Date) -> Memory {
        let body = text.trimmingCharacters(in: .whitespacesAndNewlines)
        let clipped = String(body.prefix(180))
        guard !clipped.isEmpty else { return self }
        if facts.contains(where: { $0.text.lowercased() == clipped.lowercased() }) { return self }
        var copy = self
        copy.facts.insert(Fact(id: UUID().uuidString, text: clipped, at: now.iso), at: 0)
        copy.facts = Array(copy.facts.prefix(40))
        return copy
    }

    public func appendingTurns(user: String?, say: String, at: Date) -> Memory {
        var copy = self
        if let user, !user.isEmpty {
            copy.turns.append(Turn(id: UUID().uuidString, role: "you", text: user, at: at.iso))
        }
        copy.turns.append(Turn(id: UUID().uuidString, role: "jarvis", text: say, at: at.iso))
        if copy.turns.count > 30 { copy.turns = Array(copy.turns.suffix(30)) }
        return copy
    }

    public var openReminders: [Reminder] {
        reminders
            .filter { $0.status == "open" }
            .sorted { ($0.dueAt.date ?? .distantFuture) < ($1.dueAt.date ?? .distantFuture) }
    }
}

extension Date {
    var iso: String {
        ISO8601DateFormatter().string(from: self)
    }
}

extension String {
    var date: Date? {
        ISO8601DateFormatter().date(from: self)
    }
}

public enum MemoryStore {
    public static func fileURL() -> URL {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? URL(fileURLWithPath: NSTemporaryDirectory())
        let directory = base.appendingPathComponent("Jarvis", isDirectory: true)
        try? FileManager.default.createDirectory(at: directory, withIntermediateDirectories: true)
        return directory.appendingPathComponent("memory.json")
    }

    public static func load(from url: URL = fileURL()) -> Memory {
        guard let data = try? Data(contentsOf: url),
              let memory = try? JSONDecoder().decode(Memory.self, from: data) else { return .empty }
        return memory
    }

    public static func save(_ memory: Memory, to url: URL = fileURL()) {
        guard let data = try? JSONEncoder().encode(memory) else { return }
        try? data.write(to: url, options: .atomic)
    }
}
