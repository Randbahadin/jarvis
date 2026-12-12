import XCTest
@testable import JarvisCore

final class BrainTests: XCTestCase {
    func testGreetsWithTheTimeOfDay() {
        let evening = date(2026, 12, 12, 18, 30)
        XCTAssertEqual(Brain.hear("hello", now: evening).say, "Good evening.")
        XCTAssertTrue(Brain.hear("good morning", now: evening).say.contains("It's evening here"))
    }

    func testRemembersAName() {
        let named = Brain.hear("my name is Ali")
        XCTAssertEqual(named.say, "I'll call you Ali.")
        XCTAssertEqual(Brain.hear("hello", memory: named.memory, now: date(2026, 12, 12, 18, 30)).say, "Good evening, Ali.")
    }

    func testDoesNotTreatASentenceAsAName() {
        XCTAssertFalse(Brain.hear("i am fine").handled)
        XCTAssertFalse(Brain.hear("i am worn out").handled)
        XCTAssertFalse(Brain.hear("call me tomorrow").handled)
        XCTAssertEqual(Brain.hear("i am Ali").say, "I'll call you Ali.")
    }

    func testUsesSir() {
        let result = Brain.hear("call me sir")
        XCTAssertEqual(result.say, "Very well, sir.")
        XCTAssertEqual(Brain.hear("hello", memory: result.memory, now: date(2026, 12, 12, 18, 30)).say, "Good evening, sir.")
    }

    func testTimeKeepsNotes() {
        let morning = date(2026, 12, 12, 10, 0)
        let noted = Brain.hear("note that the spare key is in the drawer", now: morning)
        let timed = Brain.hear("what time is it", memory: noted.memory, now: morning)
        XCTAssertTrue(timed.say.contains("Saturday"))
        XCTAssertTrue(timed.say.contains("December"))
        XCTAssertEqual(timed.memory.notes.count, 1)
    }

    func testNotesAndFacts() {
        let noted = Brain.hear("Jarvis, remember that the left turbine is loud")
        XCTAssertEqual(noted.say, "Noted. The left turbine is loud.")
        XCTAssertEqual(noted.memory.facts.first?.text, "The left turbine is loud")
        XCTAssertTrue(Brain.hear("what do you know", memory: noted.memory).say.contains("left turbine"))
        XCTAssertEqual(Brain.hear("forget that turbine", memory: noted.memory).memory.facts.count, 0)
        XCTAssertTrue(Brain.hear("read my notes", memory: noted.memory).say.contains("The left turbine is loud"))
        let removed = Brain.hear("delete the note about turbine", memory: noted.memory)
        XCTAssertEqual(removed.memory.notes.count, 0)
    }

    func testAfternoonReminder() {
        let morning = date(2026, 12, 12, 10, 0)
        let result = Brain.hear("remind me at 3 to call the shop", now: morning)
        XCTAssertTrue(result.say.lowercased().contains("call the shop"))
        let due = result.memory.reminders[0].dueAt.date ?? morning
        XCTAssertEqual(Calendar.current.component(.hour, from: due), 15)
        XCTAssertEqual(Calendar.current.component(.day, from: due), 12)
    }

    func testRollsReminderToTomorrow() {
        let later = date(2026, 12, 12, 16, 0)
        let result = Brain.hear("remind me at 3 to call the shop", now: later)
        let due = result.memory.reminders[0].dueAt.date ?? later
        XCTAssertEqual(Calendar.current.component(.hour, from: due), 15)
        XCTAssertEqual(Calendar.current.component(.day, from: due), 13)
    }

    func testRelativeTonightAndTomorrow() {
        let morning = date(2026, 12, 12, 10, 0)
        let relative = Brain.hear("remind me in 20 minutes to check the coolant", now: morning)
        XCTAssertTrue(relative.say.contains("in 20 minutes"))
        let due = relative.memory.reminders[0].dueAt.date ?? morning
        XCTAssertEqual(due.timeIntervalSince(morning), 20 * 60, accuracy: 1)

        let evening = date(2026, 12, 12, 18, 30)
        let tonight = Brain.hear("remind me tonight to lock up", now: evening)
        XCTAssertEqual(Calendar.current.component(.hour, from: tonight.memory.reminders[0].dueAt.date ?? evening), 20)

        let pastEight = date(2026, 12, 12, 22, 0)
        XCTAssertTrue(Brain.hear("remind me tonight to lock up", now: pastEight).say.contains("past eight"))

        let tomorrow = Brain.hear("remind me tomorrow at 8 to open the lab", now: morning)
        let opened = tomorrow.memory.reminders[0].dueAt.date ?? morning
        XCTAssertEqual(Calendar.current.component(.day, from: opened), 13)
        XCTAssertEqual(Calendar.current.component(.hour, from: opened), 8)
    }

    func testBriefingAndDone() {
        let morning = date(2026, 12, 12, 10, 0)
        let noted = Brain.hear("note that the spare key is in the drawer", now: morning)
        let reminded = Brain.hear("remind me at 3 to call the shop", memory: noted.memory, now: morning)
        let briefing = Brain.hear("brief me", memory: reminded.memory, now: morning)
        XCTAssertTrue(briefing.say.contains("Good morning"))
        XCTAssertTrue(briefing.say.contains("call the shop"))
        XCTAssertTrue(briefing.say.contains("spare key"))
        let done = Brain.hear("done with the reminder to call the shop", memory: reminded.memory, now: morning)
        XCTAssertEqual(done.memory.reminders[0].status, "done")
        XCTAssertEqual(Brain.hear("what's due", memory: done.memory, now: morning).say, "Nothing due.")
    }

    func testLeavesFreerConversation() {
        XCTAssertFalse(Brain.hear("tell me a joke").handled)
        XCTAssertTrue(Brain.offlineMind.contains("Ollama"))
    }

    func testPatchReminder() {
        let now = date(2026, 12, 12, 10, 0)
        let applied = Patches.apply(.empty, [.fact("Takes coffee black"), .reminder("call the shop", .relative(minutes: 20))], now: now)
        XCTAssertEqual(applied.memory.facts.first?.text, "Takes coffee black")
        XCTAssertEqual((applied.memory.reminders[0].dueAt.date ?? now).timeIntervalSince(now), 20 * 60, accuracy: 1)
        XCTAssertTrue(applied.line.contains("in 20 minutes"))
    }

    private func date(_ year: Int, _ month: Int, _ day: Int, _ hour: Int, _ minute: Int) -> Date {
        var parts = DateComponents()
        parts.year = year
        parts.month = month
        parts.day = day
        parts.hour = hour
        parts.minute = minute
        return Calendar.current.date(from: parts) ?? Date()
    }
}
