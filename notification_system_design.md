## Stage 1: REST API Design

### 1. Platform Actions & Core Endpoints
To support a secure, authenticated notification system for students, the application will expose three main REST API endpoints.

#### A. Fetch User Notifications
* **Endpoint:** `GET /api/v1/notifications`
* **Description:** Retrieves a paginated list of notifications for the logged-in student. It supports filtering by read status (`is_read`) and notification category type (`notification_type`).
* **Headers:**
  ```json
  {
    "Authorization": "Bearer <JWT_ACCESS_TOKEN>",
    "Content-Type": "application/json"
  }
  {
  "success": true,
  "data": [
    {
      "id": "notif_100234",
      "studentId": 1042,
      "title": "Placement Drive Notification",
      "message": "The application window for the upcoming Google recruitment drive closes in 24 hours.",
      "notificationType": "Placement",
      "isRead": false,
      "createdAt": "2026-06-17T08:30:00Z"
    }
  ],
  "pagination": {
    "currentPage": 1,
    "totalPages": 5,
    "totalItems": 48
  }
}
{
  "Authorization": "Bearer <JWT_ACCESS_TOKEN>",
  "Content-Type": "application/json"
}
{
  "success": true,
  "message": "Notification updated to read status successfully.",
  "data": {
    "id": "notif_100234",
    "isRead": true,
    "updatedAt": "2026-06-17T10:45:00Z"
  }
}
## Stage 2: Database Strategy & Query Design

### 1. Storage Type Selection & Rationale
We will utilize a **Relational Database Management System (RDBMS)**, specifically **PostgreSQL**, to act as our primary persistent data layer.

* **Structured Domain Data:** The attributes defining a notification (IDs, explicit types, booleans, timestamps) are highly uniform, structured, and map perfectly into rows and columns.
* **ACID Compliance guarantees:** Modifying read states (`isRead = true`) or writing crucial notifications requires absolute reliability. ACID compliance prevents data corruption issues and ensures a user's notification counts are accurate across all devices.
* **Complex Indexes:** PostgreSQL provides robust support for multi-column B-Tree indexing, which is vital for performing rapid lookups across millions of rows when matching a specific user ID and time window.

### 2. Database Schema Design
```sql
CREATE TYPE notification_enum AS ENUM ('Placement', 'Result', 'Event');

CREATE TABLE notifications (
    id VARCHAR(50) PRIMARY KEY,
    student_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    notification_type notification_enum NOT NULL,
    is_read BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
);
SELECT * FROM notifications 
WHERE student_id = 1042 AND is_read = false
ORDER BY created_at DESC
LIMIT 10 OFFSET 0;
UPDATE notifications 
SET is_read = true 
WHERE id = 'notif_100234' AND student_id = 1042;
## Stage 3: Query Optimization Analysis

### 1. Analysis of the Target Query
* **Target Query:** `SELECT * FROM notifications WHERE studentID = 1042 AND isRead = false ORDER BY createdAt ASC;`
* **Performance Assessment:** While logically sound, this query will time out in a production environment containing 5,000,000 records. Because no index targets this search sequence, the database runs a slow $O(N)$ sequential scan.
* **Computational Cost Breakdown:** The runtime time complexity is $O(N)$ where $N$ is the total volume of records in the table. The memory space complexity scales up to $O(K \log K)$ (where $K$ is the number of rows matching that specific student) because the database has to execute a manual sorting operation for `ORDER BY createdAt` at runtime.

### 2. Evaluation of Teammate's Indexing Advice
The advice to *"add indexes on every single column to be safe"* is an anti-pattern that will degrade system performance.
* **Write Penalties:** Every index created adds substantial background processing overhead to write paths (`INSERT`, `UPDATE`, `DELETE`). Whenever a bulk notification is broadcasted, the database has to stop and rewrite all six individual index trees, locking tables and slowing down the backend application.
* **The Optimal Solution:** Instead of six single column indexes, we should create a single, unified **Composite Index** that perfectly matches our query filters:
  ```sql
  CREATE INDEX idx_student_unread_date ON notifications (student_id, is_read, created_at ASC);
  SELECT DISTINCT student_id 
FROM notifications 
WHERE notification_type = 'Placement' 
  AND created_at >= NOW() - INTERVAL '7 days';
  ## Stage 4: High-Volume Page Loads

### 1. Recommended Caching Architecture
To prevent the relational database from crashing when thousands of students concurrently refresh their apps during high-traffic events, an intermediate in-memory caching database layer (**Redis**) must be placed in front of PostgreSQL.

* **How it Operates:** When the backend receives a notification fetch request, it checks Redis first using a structured cache key (e.g., `student:1042:unread`). 
  * **Cache Hit:** If the data is found in Redis memory, it returns the payload in microseconds, preventing any database disk reads.
  * **Cache Miss:** If the data isn't in Redis, the app fetches it from PostgreSQL once, saves a copy to Redis with a 5-minute expiration window (Time-To-Live / TTL), and sends it to the user.

### 2. Strategy Trade-offs
| Architectural Optimization | System Advantages | Core Trade-offs & Risks |
| :--- | :--- | :--- |
| **In-Memory Caching (Redis)** | Removes high-frequency load from the database; speeds up response times to millisecond ranges under massive traffic. | **Cache Stale Data:** If an administrator marks a notification as deleted, the student might still see it for up to 5 minutes until the Redis TTL expires or a code eviction fires. |
| **Client Throttling / Debouncing** | Limits how often the frontend client can request updates from the network layer. | **Delay:** Real-time urgency is slightly compromised, as notifications could take a few extra minutes to show up on screen. |
## Stage 4: High-Volume Page Loads

### 1. Recommended Caching Architecture
To prevent the relational database from crashing when thousands of students concurrently refresh their apps during high-traffic events, an intermediate in-memory caching database layer (**Redis**) must be placed in front of PostgreSQL.

* **How it Operates:** When the backend receives a notification fetch request, it checks Redis first using a structured cache key (e.g., `student:1042:unread`). 
  * **Cache Hit:** If the data is found in Redis memory, it returns the payload in microseconds, preventing any database disk reads.
  * **Cache Miss:** If the data isn't in Redis, the app fetches it from PostgreSQL once, saves a copy to Redis with a 5-minute expiration window (Time-To-Live / TTL), and sends it to the user.

### 2. Strategy Trade-offs
| Architectural Optimization | System Advantages | Core Trade-offs & Risks |
| :--- | :--- | :--- |
| **In-Memory Caching (Redis)** | Removes high-frequency load from the database; speeds up response times to millisecond ranges under massive traffic. | **Cache Stale Data:** If an administrator marks a notification as deleted, the student might still see it for up to 5 minutes until the Redis TTL expires or a code eviction fires. |
| **Client Throttling / Debouncing** | Limits how often the frontend client can request updates from the network layer. | **Delay:** Real-time urgency is slightly compromised, as notifications could take a few extra minutes to show up on screen. |
## Stage 4: High-Volume Page Loads

### 1. Recommended Caching Architecture
To prevent the relational database from crashing when thousands of students concurrently refresh their apps during high-traffic events, an intermediate in-memory caching database layer (**Redis**) must be placed in front of PostgreSQL.

* **How it Operates:** When the backend receives a notification fetch request, it checks Redis first using a structured cache key (e.g., `student:1042:unread`). 
  * **Cache Hit:** If the data is found in Redis memory, it returns the payload in microseconds, preventing any database disk reads.
  * **Cache Miss:** If the data isn't in Redis, the app fetches it from PostgreSQL once, saves a copy to Redis with a 5-minute expiration window (Time-To-Live / TTL), and sends it to the user.

### 2. Strategy Trade-offs
| Architectural Optimization | System Advantages | Core Trade-offs & Risks |
| :--- | :--- | :--- |
| **In-Memory Caching (Redis)** | Removes high-frequency load from the database; speeds up response times to millisecond ranges under massive traffic. | **Cache Stale Data:** If an administrator marks a notification as deleted, the student might still see it for up to 5 minutes until the Redis TTL expires or a code eviction fires. |
| **Client Throttling / Debouncing** | Limits how often the frontend client can request updates from the network layer. | **Delay:** Real-time urgency is slightly compromised, as notifications could take a few extra minutes to show up on screen. |
## Stage 4: High-Volume Page Loads

### 1. Recommended Caching Architecture
To prevent the relational database from crashing when thousands of students concurrently refresh their apps during high-traffic events, an intermediate in-memory caching database layer (**Redis**) must be placed in front of PostgreSQL.

* **How it Operates:** When the backend receives a notification fetch request, it checks Redis first using a structured cache key (e.g., `student:1042:unread`). 
  * **Cache Hit:** If the data is found in Redis memory, it returns the payload in microseconds, preventing any database disk reads.
  * **Cache Miss:** If the data isn't in Redis, the app fetches it from PostgreSQL once, saves a copy to Redis with a 5-minute expiration window (Time-To-Live / TTL), and sends it to the user.

### 2. Strategy Trade-offs
| Architectural Optimization | System Advantages | Core Trade-offs & Risks |
| :--- | :--- | :--- |
| **In-Memory Caching (Redis)** | Removes high-frequency load from the database; speeds up response times to millisecond ranges under massive traffic. | **Cache Stale Data:** If an administrator marks a notification as deleted, the student might still see it for up to 5 minutes until the Redis TTL expires or a code eviction fires. |
| **Client Throttling / Debouncing** | Limits how often the frontend client can request updates from the network layer. | **Delay:** Real-time urgency is slightly compromised, as notifications could take a few extra minutes to show up on screen. |
def handle_bulk_notification_request(target_filters, notification_payload):
    student_ids = database.get_students_by_filter(target_filters)
    
    bulk_records = []
    for s_id in student_ids:
        bulk_records.append({
            "id": generate_unique_uuid(),
            "student_id": s_id,
            "message": notification_payload.text,
            "notification_type": notification_payload.type,
            "is_read": False
        })
    database.insert_many_into_notifications(bulk_records)
    
    for record in bulk_records:
        message_broker.publish(
            queue_name="email_worker_queue",
            message_payload={
                "notification_id": record["id"],
                "student_id": record["student_id"],
                "subject": notification_payload.title,
                "body": record["message"]
            }
        )
    
    return HTTP_Response(status=202, message="Bulk operations successfully queued.")


def run_email_queue_worker():
    while True:
        job = message_broker.pop_next_message("email_worker_queue")
        try:
            recipient_email = database.get_email_by_student_id(job.student_id)
            email_gateway.send_email(to=recipient_email, subject=job.subject, body=job.body)
            logger.info(f"Successfully sent email for notification ID {job.notification_id}")
        except NetworkGatewayException as error:
            message_broker.requeue_with_delay(job, backoff_seconds=60)
            logger.error(f"Failed to send email for notification {job.notification_id}. Requeueing.")
---
