const PRIORITY_WEIGHTS = {
    'Placement': 3,
    'Result': 2,
    'Event': 1
};

const MOCK_DATA_STREAM = [
    { id: "1", title: "Urgent: Off-Campus Drive", notificationType: "Placement", isRead: false, createdAt: "2026-06-17T09:00:00.000Z", message: "Top tech firm is hiring developers." },
    { id: "2", title: "Semester Exam Results Out", notificationType: "Result", isRead: false, createdAt: "2026-06-17T10:30:00.000Z", message: "Check portal for final grades." },
    { id: "3", title: "Annual Cultural Fest 2026", notificationType: "Event", isRead: false, createdAt: "2026-06-17T11:00:00.000Z", message: "Registrations open for main events." },
    { id: "4", title: "Placement Interview Schedule", notificationType: "Placement", isRead: false, createdAt: "2026-06-17T11:45:00.000Z", message: "Shortlisted candidates check email." },
    { id: "5", title: "Revaluation Process Notice", notificationType: "Result", isRead: true, createdAt: "2026-06-16T14:00:00.000Z", message: "Form submission closes this weekend." },
    { id: "6", title: "Guest Lecture on Cloud Systems", notificationType: "Event", isRead: false, createdAt: "2026-06-17T08:15:00.000Z", message: "Join using the classroom link." },
    { id: "7", title: "Mass Hiring Update", notificationType: "Placement", isRead: false, createdAt: "2026-06-16T09:00:00.000Z", message: "Package details updated on drive dashboard." },
    { id: "8", title: "Supplementary Exam Timeline", notificationType: "Result", isRead: false, createdAt: "2026-06-17T12:00:00.000Z", message: "Timetable updated for deep backlogs." },
    { id: "9", title: "Hackathon Registration open", notificationType: "Event", isRead: false, createdAt: "2026-06-15T10:00:00.000Z", message: "Cash prizes up to 50k INR." },
    { id: "10", title: "Core Engineering Interview", notificationType: "Placement", isRead: false, createdAt: "2026-06-17T12:05:00.000Z", message: "Reporting time is 9 AM tomorrow." },
    { id: "11", title: "Sports Day Registration", notificationType: "Event", isRead: false, createdAt: "2026-06-17T06:00:00.000Z", message: "Submit team sheets to the physical director." }
];

async function fetchAndProcessNotifications() {
    try {
        const notifications = MOCK_DATA_STREAM;
        
        const sortedPriorityInbox = notifications
            .filter(item => item.isRead === false || item.isRead === 'false')
            .sort((a, b) => {
                const weightA = PRIORITY_WEIGHTS[a.notificationType] || 0;
                const weightB = PRIORITY_WEIGHTS[b.notificationType] || 0;
                
                if (weightB !== weightA) {
                    return weightB - weightA;
                }
                
                return new Date(b.createdAt) - new Date(a.createdAt);
            })
            .slice(0, 10);
            
        console.table(sortedPriorityInbox.map((item, index) => ({
            Rank: index + 1,
            Category: item.notificationType,
            Title: item.title,
            Timestamp: item.createdAt,
            Status: "Unread"
        })));
        
    } catch (error) {
        console.error(error.message);
    }
}

fetchAndProcessNotifications();