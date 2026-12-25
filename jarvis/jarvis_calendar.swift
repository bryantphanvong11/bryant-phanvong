import EventKit
import Foundation

struct Request: Decodable {
    var op: String
    var start: Double
    var end: Double
    var title: String?
    var location: String?
    var approvedConflicts: [String]?
}

struct Event: Encodable {
    let key: String
    let title: String
    let start: Double
    let end: Double
    let location: String?
    let allDay: Bool

    init(_ event: EKEvent) {
        key = "\(event.calendarItemIdentifier)|\(event.startDate.timeIntervalSince1970)|\(event.endDate.timeIntervalSince1970)|\(event.title ?? "")"
        title = event.title ?? "Untitled event"
        start = event.startDate.timeIntervalSince1970
        end = event.endDate.timeIntervalSince1970
        location = event.location
        allDay = event.isAllDay
    }
}

struct Result: Encodable {
    var status: String
    var events: [Event]? = nil
    var error: String? = nil
}

@main
struct CalendarBridge {
    static func main() async {
        let result: Result
        do {
            let input = FileHandle.standardInput.readDataToEndOfFile()
            let request = try JSONDecoder().decode(Request.self, from: input)
            result = try await run(request)
        } catch {
            result = Result(status: "error", error: error.localizedDescription)
        }
        if let output = try? JSONEncoder().encode(result) {
            FileHandle.standardOutput.write(output)
        }
    }

    static func run(_ request: Request) async throws -> Result {
        guard request.start.isFinite, request.end.isFinite, request.start < request.end else {
            return Result(status: "error", error: "The end must be after the start.")
        }
        guard request.op == "list" || request.op == "save" else {
            return Result(status: "error", error: "Unknown Calendar operation.")
        }

        let store = EKEventStore()
        guard try await store.requestFullAccessToEvents() else {
            return Result(status: "error", error: "Allow full Calendar access in System Settings.")
        }
        let start = Date(timeIntervalSince1970: request.start)
        let end = Date(timeIntervalSince1970: request.end)
        let events = store.events(matching: store.predicateForEvents(
            withStart: start, end: end, calendars: nil
        )).filter {
            $0.status != .canceled && $0.startDate < end && $0.endDate > start
        }.sorted { $0.startDate < $1.startDate }

        if request.op == "list" {
            return Result(status: "listed", events: events.map(Event.init))
        }
        let overlaps = events.map(Event.init)
        let approved = Set(request.approvedConflicts ?? [])
        guard overlaps.allSatisfy({ approved.contains($0.key) }) else {
            return Result(status: "conflict", events: overlaps)
        }
        guard let calendar = store.defaultCalendarForNewEvents, calendar.allowsContentModifications else {
            return Result(status: "error", error: "Apple Calendar has no writable default calendar.")
        }
        guard let title = request.title?.trimmingCharacters(in: .whitespacesAndNewlines),
              !title.isEmpty else {
            return Result(status: "error", error: "A meeting title is required.")
        }

        let event = EKEvent(eventStore: store)
        event.calendar = calendar
        event.title = title
        event.startDate = start
        event.endDate = end
        event.location = request.location
        try store.save(event, span: .thisEvent, commit: true)
        return Result(status: "saved")
    }
}
