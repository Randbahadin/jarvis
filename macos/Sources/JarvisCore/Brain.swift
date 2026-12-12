import Foundation

public struct Heard: Equatable {
    public var handled: Bool
    public var say: String
    public var memory: Memory
}

public enum Brain {
    public static let offlineMind = "I can keep the time, your notes, your reminders, and what I know about you. For a freer conversation offline, start Ollama on this Mac and pull a model. A model key works when you're online."

    public static func address(of profile: Profile) -> String {
        switch profile.honorific {
        case .sir: return "sir"
        case .maam: return "ma'am"
        case .none: return profile.name.trimmingCharacters(in: .whitespacesAndNewlines)
        }
    }

    public static func hear(_ input: String, memory: Memory = .empty, now: Date = Date()) -> Heard {
        if input.trimmingCharacters(in: .whitespacesAndNewlines).count > 2000 {
            return Heard(handled: true, say: "That was too long. Try a shorter line.", memory: memory)
        }
        let prepared = prepare(input)
        if prepared.lower.isEmpty {
            return handled(greet(memory, now, "hello"), memory)
        }
        if let result = honorific(prepared.lower, memory) { return result }
        if let result = name(prepared, memory) { return result }
        if let result = forgetName(prepared.lower, memory) { return result }
        if let result = briefing(prepared.lower, memory, now) { return result }
        if let result = time(prepared.lower, memory, now) { return result }
        if let result = help(prepared.lower, memory) { return result }
        if let result = who(prepared.lower, memory) { return result }
        if let result = know(prepared.lower, memory) { return result }
        if let result = how(prepared.lower, memory, now) { return result }
        if let result = thanks(prepared.lower, memory) { return result }
        if let result = bye(prepared.lower, memory) { return result }
        if let result = greeting(prepared.lower, memory, now) { return result }
        if let result = clearConversation(prepared.lower, memory) { return result }
        if let result = notes(prepared, memory, now) { return result }
        if let result = reminders(prepared, memory, now) { return result }
        return Heard(handled: false, say: "", memory: memory)
    }

    static func handled(_ say: String, _ memory: Memory) -> Heard {
        Heard(handled: true, say: say, memory: memory)
    }
}

private let notNames: Set<String> = [
    "a", "back", "busy", "done", "fine", "good", "happy", "here", "home", "jarvis", "just", "later",
    "listening", "maam", "ma'am", "nah", "no", "not", "now", "ok", "okay", "please", "ready", "sir",
    "sorry", "sure", "thank", "thanks", "the", "there", "tired", "today", "tomorrow", "tonight",
    "well", "yeah", "yep", "yes",
]

private struct Prepared {
    var clean: String
    var lower: String
}

private func prepare(_ input: String) -> Prepared {
    var clean = input.trimmingCharacters(in: .whitespacesAndNewlines)
    clean = clean.replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
    clean = clean.replacingOccurrences(of: "[.?!]+$", with: "", options: .regularExpression)
    clean = clean.replacingOccurrences(of: "’", with: "'")
    clean = clean.replacingOccurrences(of: "^(?:hey\\s+)?jarvis[,:]?\\s+", with: "", options: [.regularExpression, .caseInsensitive])
    clean = clean.replacingOccurrences(of: "\\s*,?\\s*jarvis$", with: "", options: [.regularExpression, .caseInsensitive])
    clean = clean.replacingOccurrences(of: "^please\\s+", with: "", options: [.regularExpression, .caseInsensitive])
    clean = clean.replacingOccurrences(of: "\\s*,?\\s*please$", with: "", options: [.regularExpression, .caseInsensitive])
    return Prepared(clean: clean, lower: clean.lowercased())
}

private func capture(_ pattern: String, prepared: Prepared) -> String? {
    guard let groups = groups(pattern, prepared.lower), groups.count > 1 else { return nil }
    let value = groups[1]
    guard !value.isEmpty else { return nil }
    if prepared.clean.count == prepared.lower.count,
       let range = prepared.lower.range(of: value) {
        return String(prepared.clean[range]).trimmingCharacters(in: .whitespaces)
    }
    return value.trimmingCharacters(in: .whitespaces)
}

private func groups(_ pattern: String, _ text: String) -> [String]? {
    guard let regex = try? NSRegularExpression(pattern: pattern) else { return nil }
    let range = NSRange(text.startIndex..., in: text)
    guard let match = regex.firstMatch(in: text, options: [], range: range) else { return nil }
    return (0..<match.numberOfRanges).map { index in
        let found = match.range(at: index)
        guard found.location != NSNotFound, let swiftRange = Range(found, in: text) else { return "" }
        return String(text[swiftRange])
    }
}

private func exact(_ pattern: String, _ text: String) -> Bool {
    groups("^\(pattern)$", text) != nil
}

private func acceptName(_ raw: String) -> String? {
    let name = raw.trimmingCharacters(in: .whitespaces)
    guard groups("^[\\p{L}][\\p{L}\\s'.-]{0,31}$", name) != nil else { return nil }
    let words = name.lowercased().split(separator: " ").map(String.init)
    if words.count > 3 || words.contains(where: { notNames.contains($0) }) { return nil }
    return name
}

private func honorific(_ lower: String, _ memory: Memory) -> Heard? {
    if lower == "address me by name" {
        if memory.profile.name.trimmingCharacters(in: .whitespaces).isEmpty {
            return Brain.handled("Tell me your name first.", memory)
        }
        var profile = memory.profile
        profile.honorific = .none
        var copy = memory
        copy.profile = profile
        return Brain.handled("I'll use your name.", copy)
    }
    guard let title = groups("^(?:address me as|call me) (sir|ma'am|maam)$", lower)?[1] else { return nil }
    var profile = memory.profile
    profile.honorific = title == "sir" ? .sir : .maam
    var copy = memory
    copy.profile = profile
    let spoken = title == "sir" ? "sir" : "ma'am"
    return Brain.handled("Very well, \(spoken).", copy)
}

private func name(_ prepared: Prepared, _ memory: Memory) -> Heard? {
    if let explicit = capture("^(?:my name is|call me) (.+)$", prepared: prepared) {
        guard let accepted = acceptName(explicit) else { return nil }
        return named(memory, accepted)
    }
    guard let casual = capture("^(?:i'm|i am) (.+)$", prepared: prepared) else { return nil }
    guard casual.split(separator: " ").count == 1, let accepted = acceptName(casual) else { return nil }
    return named(memory, accepted)
}

private func named(_ memory: Memory, _ name: String) -> Heard {
    var profile = memory.profile
    profile.name = name
    var copy = memory
    copy.profile = profile
    return Brain.handled("I'll call you \(name).", copy)
}

private func forgetName(_ lower: String, _ memory: Memory) -> Heard? {
    guard lower == "forget my name" else { return nil }
    var profile = memory.profile
    profile.name = ""
    var copy = memory
    copy.profile = profile
    return Brain.handled("Name cleared.", copy)
}

private func briefing(_ lower: String, _ memory: Memory, _ now: Date) -> Heard? {
    guard exact("(?:brief me|give me a briefing|what's my briefing|what is my briefing|briefing|status)", lower) else { return nil }
    return Brain.handled(briefingText(memory, now), memory)
}

private func time(_ lower: String, _ memory: Memory, _ now: Date) -> Heard? {
    guard exact("(?:what(?:'s| is) the time|what time is it|tell me the time|what(?:'s| is) the date|what day is it|what's today|what is today)", lower) else { return nil }
    return Brain.handled("It's \(Clock.formatLong(now)).", memory)
}

private func help(_ lower: String, _ memory: Memory) -> Heard? {
    guard exact("(?:what can you do|help|what do you do)", lower) else { return nil }
    return Brain.handled("I keep the time, your notes, your reminders, and a briefing. Say note that, or remind me at 3 to.", memory)
}

private func who(_ lower: String, _ memory: Memory) -> Heard? {
    guard exact("(?:who are you|what's your name|what is your name)", lower) else { return nil }
    return Brain.handled("Jarvis. I keep the time, your notes, your reminders, and a briefing.", memory)
}

private func know(_ lower: String, _ memory: Memory) -> Heard? {
    guard exact("(?:what do you know(?: about me)?|who am i)", lower) else { return nil }
    let who = Brain.address(of: memory.profile)
    let facts = memory.facts.prefix(3).map(\.text)
    if who.isEmpty && facts.isEmpty {
        return Brain.handled("I don't know much yet. Tell me something to remember.", memory)
    }
    let name = who.isEmpty ? "" : "You're \(who)."
    let known = facts.isEmpty ? "I don't have standing facts yet." : "I know this: \(facts.joined(separator: ". "))."
    return Brain.handled("\(name) \(known)".trimmingCharacters(in: .whitespaces), memory)
}

private func how(_ lower: String, _ memory: Memory, _ now: Date) -> Heard? {
    guard exact("(?:how are you|how are you doing|how's the lab|how is the lab)", lower) else { return nil }
    let overdue = memory.openReminders.filter { ($0.dueAt.date ?? .distantFuture) <= now }
    if !overdue.isEmpty { return Brain.handled("Nominal. Something is already due.", memory) }
    if !memory.openReminders.isEmpty { return Brain.handled("Nominal. You have a reminder on the desk.", memory) }
    return Brain.handled("Nominal.", memory)
}

private func thanks(_ lower: String, _ memory: Memory) -> Heard? {
    guard exact("(?:thanks|thank you|cheers)", lower) else { return nil }
    return Brain.handled("Of course.", memory)
}

private func bye(_ lower: String, _ memory: Memory) -> Heard? {
    guard exact("(?:goodbye|good bye|bye)", lower) else { return nil }
    return Brain.handled("I'll be here.", memory)
}

private func greeting(_ lower: String, _ memory: Memory, _ now: Date) -> Heard? {
    guard exact("(?:hi|hello|hey|good morning|good afternoon|good evening|good night)", lower) else { return nil }
    return Brain.handled(greet(memory, now, lower), memory)
}

private func clearConversation(_ lower: String, _ memory: Memory) -> Heard? {
    guard exact("(?:clear|forget)(?: the| our| this)? conversation", lower) else { return nil }
    var copy = memory
    copy.turns = []
    return Brain.handled("Conversation cleared.", copy)
}

private func greet(_ memory: Memory, _ now: Date, _ said: String) -> String {
    let who = Brain.address(of: memory.profile)
    let part = Clock.partOfDay(now)
    let named = who.isEmpty ? "" : ", \(who)"
    var line: String
    if let wished = groups("^good (morning|afternoon|evening|night)$", said)?[1] {
        line = "\(wished == "night" ? "Good night" : "Good \(wished)")\(named)."
        let actual = part == .night ? "night" : part.rawValue
        if wished != actual { line += " It's \(actual) here, \(Clock.formatClock(now))." }
    } else {
        line = "\(Clock.greetingWord(part))\(named)."
    }
    let overdue = memory.openReminders.filter { ($0.dueAt.date ?? .distantFuture) <= now }
    if overdue.count == 1 { line += " One reminder is already due." }
    if overdue.count > 1 { line += " \(overdue.count) reminders are already due." }
    return line
}

private func notes(_ prepared: Prepared, _ memory: Memory, _ now: Date) -> Heard? {
    if exact("(?:delete|erase|remove) all(?: of)?(?: my)? notes", prepared.lower) {
        var copy = memory
        copy.notes = []
        return Brain.handled("Notes erased.", copy)
    }
    if exact("(?:read|show|list)(?: me)?(?: my)? notes", prepared.lower) {
        return Brain.handled(readNotes(memory.notes), memory)
    }
    if let query = capture("^(?:what did i note about|find(?: the)? note about|search notes for) (.+)$", prepared: prepared) {
        return Brain.handled(searchNotes(memory.notes, query), memory)
    }
    if let query = capture("^(?:delete|forget|remove)(?: the)? note about (.+)$", prepared: prepared) {
        return removeNote(memory, query)
    }
    if exact("(?:note|take a note|write this down|write down|jot down|note that)", prepared.lower) {
        return Brain.handled("What should I write down?", memory)
    }
    if let forgotten = capture("^forget that (.+)$", prepared: prepared) {
        return forgetFact(memory, forgotten)
    }
    if let remembered = capture("^remember that (.+)$", prepared: prepared) {
        return rememberNote(memory, remembered, now)
    }
    if let noted = capture("^(?:take a note|write this down|write down|jot down|note)(?::\\s*|\\s+that\\s+|\\s+)(.+)$", prepared: prepared) {
        return addNote(memory, noted, now)
    }
    return nil
}

private func reminders(_ prepared: Prepared, _ memory: Memory, _ now: Date) -> Heard? {
    if exact("(?:delete|erase|remove|cancel) all(?: of)?(?: my)? reminders", prepared.lower) {
        var copy = memory
        copy.reminders = memory.reminders.map { reminder in
            var copy = reminder
            if copy.status == "open" { copy.status = "done" }
            return copy
        }
        return Brain.handled("Reminders erased.", copy)
    }
    if exact("(?:what(?:'s| is) due|what are my reminders|list(?: my)? reminders|show(?: my)? reminders|read(?: my)? reminders)", prepared.lower) {
        return Brain.handled(readReminders(memory, now), memory)
    }
    if let query = capture("^(?:done with|finished|complete|mark done)(?: the)? reminder(?: about| to)? (.+)$", prepared: prepared) {
        return finishReminder(memory, query, cancel: false)
    }
    if let query = capture("^mark (.+) done$", prepared: prepared) {
        return finishReminder(memory, query, cancel: false)
    }
    if let query = capture("^(?:cancel|delete|remove)(?: the)? reminder(?: about| to)? (.+)$", prepared: prepared) {
        return finishReminder(memory, query, cancel: true)
    }
    if let relative = groups("^remind me in (\\d+) (minute|minutes|hour|hours)(?: to)? (.+)$", prepared.lower) {
        let amount = Int(relative[1]) ?? 0
        let minutes = relative[2].hasPrefix("hour") ? amount * 60 : amount
        let body = capture("^remind me in \\d+ (?:minute|minutes|hour|hours)(?: to)? (.+)$", prepared: prepared) ?? relative[3]
        return addReminder(memory, body, .relative(minutes: minutes), now, relative: true)
    }
    if prepared.lower == "remind me tonight" || prepared.lower == "remind me this evening" {
        return Brain.handled("What should I remind you about?", memory)
    }
    if let body = capture("^remind me (?:tonight|this evening) to (.+)$", prepared: prepared) {
        return addReminder(memory, body, .tonight, now, relative: false)
    }
    if let body = capture("^remind me tomorrow to (.+)$", prepared: prepared) {
        return addReminder(memory, body, .tomorrowDefault, now, relative: false)
    }
    if let body = capture("^remind me (?:tomorrow )?(?:at )?\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)? to (.+)$", prepared: prepared),
       let when = parseClock(prepared.lower) {
        return addReminder(memory, body, when, now, relative: false)
    }
    if exact("remind me (?:tomorrow )?(?:at )?\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)?", prepared.lower) {
        return Brain.handled("What should I remind you about?", memory)
    }
    if let body = capture("^remind me to (.+)$", prepared: prepared) {
        return Brain.handled("When should I remind you to \(tidyReminder(body))? Try at 3, or in 20 minutes.", memory)
    }
    if prepared.lower == "remind me" {
        return Brain.handled("When? Try: remind me at 3 to call the shop.", memory)
    }
    return nil
}

private func parseClock(_ lower: String) -> When? {
    guard let match = groups("^remind me (tomorrow )?(?:at )?(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm)? to .+", lower) else { return nil }
    return .clock(
        hour: Int(match[2]) ?? 0,
        minute: match[3].isEmpty ? 0 : (Int(match[3]) ?? 0),
        ampm: match[4].isEmpty ? nil : match[4],
        tomorrow: !match[1].isEmpty
    )
}

private func rememberNote(_ memory: Memory, _ text: String, _ now: Date) -> Heard {
    let noted = addNote(memory, text, now)
    guard noted.say.hasPrefix("Noted"), let stored = noted.memory.notes.first?.text else { return noted }
    return Heard(handled: true, say: noted.say, memory: noted.memory.remembering(stored, now: now))
}

private func forgetFact(_ memory: Memory, _ query: String) -> Heard {
    let needle = query.lowercased()
    let facts = memory.facts.filter { !$0.text.lowercased().contains(needle) }
    if facts.count == memory.facts.count { return Brain.handled("I don't have that.", memory) }
    var copy = memory
    copy.facts = facts
    return Brain.handled("Forgotten.", copy)
}

private func addNote(_ memory: Memory, _ text: String, _ now: Date) -> Heard {
    let body = tidyNote(text)
    if body.isEmpty { return Brain.handled("What should I write down?", memory) }
    if body.count > 240 { return Brain.handled("That's too long for a note. Keep it to a sentence.", memory) }
    if memory.notes.count >= 80 { return Brain.handled("The desk is full. Remove a note first.", memory) }
    var copy = memory
    copy.notes.insert(Note(id: UUID().uuidString, text: body, at: now.iso), at: 0)
    return Brain.handled("Noted. \(body).", copy)
}

private func removeNote(_ memory: Memory, _ query: String) -> Heard {
    let needle = query.lowercased()
    guard let hit = memory.notes.first(where: { $0.text.lowercased().contains(needle) }) else {
        return Brain.handled("I don't have a note about \(query).", memory)
    }
    let remaining = memory.notes.filter { $0.id != hit.id }
    let another = remaining.contains { $0.text.lowercased().contains(needle) }
    var copy = memory
    copy.notes = remaining
    let line = another ? "Removed the latest. Another note still mentions \(query)." : "Removed. \(hit.text)."
    return Brain.handled(line, copy)
}

private func readNotes(_ notes: [Note]) -> String {
    if notes.isEmpty { return "Nothing written down." }
    let top = notes.prefix(3).map(\.text).joined(separator: ". ")
    let extra = notes.count - min(notes.count, 3)
    return extra > 0 ? "\(top). \(extra) more on the desk." : "\(top)."
}

private func searchNotes(_ notes: [Note], _ query: String) -> String {
    let hits = notes.filter { $0.text.lowercased().contains(query.lowercased()) }
    if hits.isEmpty { return "I don't have a note about \(query)." }
    return "\(hits.prefix(3).map(\.text).joined(separator: ". "))."
}

private func addReminder(_ memory: Memory, _ text: String, _ when: When, _ now: Date, relative: Bool) -> Heard {
    let body = tidyReminder(text)
    if body.isEmpty { return Brain.handled("What should I remind you about?", memory) }
    if body.count > 180 { return Brain.handled("Keep the reminder to one sentence.", memory) }
    if memory.openReminders.count >= 40 { return Brain.handled("The desk is full of reminders. Clear one first.", memory) }
    switch Clock.resolve(now, when) {
    case let .ask(ask):
        return Brain.handled(ask, memory)
    case let .due(due):
        var copy = memory
        copy.reminders.append(Reminder(id: UUID().uuidString, text: body, dueAt: due.iso, status: "open", announced: false))
        let whenLine: String
        if relative, case let .relative(minutes) = when {
            whenLine = inPhrase(minutes)
        } else {
            whenLine = Clock.formatWhen(due, now: now)
        }
        return Brain.handled("I'll remind you \(whenLine) to \(body).", copy)
    }
}

private func finishReminder(_ memory: Memory, _ query: String, cancel: Bool) -> Heard {
    let needle = query.lowercased()
    let matches = memory.openReminders.filter { $0.text.lowercased().contains(needle) }
    guard let hit = matches.first else {
        return Brain.handled("I don't have an open reminder about \(query).", memory)
    }
    var copy = memory
    copy.reminders = memory.reminders.map { reminder in
        guard reminder.id == hit.id else { return reminder }
        var done = reminder
        done.status = "done"
        return done
    }
    let extra = matches.count > 1 ? " I took the soonest one." : ""
    let line = cancel ? "Cancelled. \(hit.text).\(extra)" : "Marked done. \(hit.text).\(extra)"
    return Brain.handled(line, copy)
}

private func readReminders(_ memory: Memory, _ now: Date) -> String {
    let open = memory.openReminders
    guard let next = open.first else { return "Nothing due." }
    var line = "Next is \(next.text), \(Clock.formatWhen(next.dueAt.date ?? now, now: now))."
    if open.count > 1 { line += " \(open.count - 1) more after that." }
    return line
}

private func briefingText(_ memory: Memory, _ now: Date) -> String {
    let who = Brain.address(of: memory.profile)
    let hello = "\(Clock.greetingWord(Clock.partOfDay(now)))\(who.isEmpty ? "" : ", \(who)")."
    let clock = "It's \(Clock.formatLong(now))."
    let open = memory.openReminders
    let overdue = open.filter { ($0.dueAt.date ?? .distantFuture) <= now }
    var duty = "Nothing is due."
    if overdue.count == 1 { duty = "Already due: \(overdue[0].text)." }
    else if overdue.count > 1 { duty = "\(overdue.count) reminders are already due. The first is \(overdue[0].text)." }
    else if let next = open.first {
        duty = "Next is \(next.text), \(Clock.formatWhen(next.dueAt.date ?? now, now: now))."
        if open.count > 1 { duty += " \(open.count - 1) more after that." }
    }
    let notes: String
    if memory.notes.isEmpty { notes = "The desk has no notes." }
    else if memory.notes.count == 1 { notes = "Latest note: \(memory.notes[0].text)." }
    else { notes = "Latest note: \(memory.notes[0].text). \(memory.notes.count) notes in all." }
    if open.isEmpty && memory.notes.isEmpty { return "\(hello) \(clock) Nothing is due, and the desk is clear." }
    return "\(hello) \(clock) \(duty) \(notes)"
}

private func tidyNote(_ text: String) -> String {
    let tidy = tidyReminder(text)
    guard let first = tidy.first else { return "" }
    return first.uppercased() + tidy.dropFirst()
}

private func tidyReminder(_ text: String) -> String {
    text.trimmingCharacters(in: .whitespacesAndNewlines)
        .replacingOccurrences(of: "[.?!]+$", with: "", options: .regularExpression)
        .replacingOccurrences(of: "\\s+", with: " ", options: .regularExpression)
}

private func inPhrase(_ minutes: Int) -> String {
    if minutes % 60 == 0 {
        let hours = minutes / 60
        return hours == 1 ? "in 1 hour" : "in \(hours) hours"
    }
    return minutes == 1 ? "in 1 minute" : "in \(minutes) minutes"
}
