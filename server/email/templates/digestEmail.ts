/**
 * Email Digest Templates
 * HTML and text templates for notification digest emails
 */

export interface DigestNotification {
  id: string;
  title: string;
  description?: string;
  type: "compliance" | "payment" | "system" | "message";
  priority: "high" | "normal" | "low";
  createdAt: number;
}

export interface DigestEmailData {
  userName: string;
  userEmail: string;
  notifications: DigestNotification[];
  digestType: "daily" | "weekly";
  unsubscribeUrl: string;
  preferencesUrl: string;
  viewAllUrl: string;
}

/**
 * Get color for notification type
 */
function getTypeColor(type: string): string {
  switch (type) {
    case "compliance":
      return "#DC2626"; // Red
    case "payment":
      return "#059669"; // Green
    case "system":
      return "#0891B2"; // Cyan
    case "message":
      return "#7C3AED"; // Purple
    default:
      return "#6B7280"; // Gray
  }
}

/**
 * Get icon for notification type
 */
function getTypeIcon(type: string): string {
  switch (type) {
    case "compliance":
      return "⚠️";
    case "payment":
      return "💰";
    case "system":
      return "⚙️";
    case "message":
      return "💬";
    default:
      return "📢";
  }
}

/**
 * Get label for notification type
 */
function getTypeLabel(type: string): string {
  switch (type) {
    case "compliance":
      return "Compliance";
    case "payment":
      return "Payment";
    case "system":
      return "System";
    case "message":
      return "Message";
    default:
      return "Notification";
  }
}

/**
 * Get priority badge color
 */
function getPriorityColor(priority: string): string {
  switch (priority) {
    case "high":
      return "#DC2626"; // Red
    case "normal":
      return "#F59E0B"; // Amber
    case "low":
      return "#10B981"; // Green
    default:
      return "#6B7280"; // Gray
  }
}

/**
 * Format date for email
 */
function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Group notifications by type
 */
function groupNotificationsByType(
  notifications: DigestNotification[]
): Record<string, DigestNotification[]> {
  return notifications.reduce(
    (acc, notification) => {
      const type = notification.type;
      if (!acc[type]) {
        acc[type] = [];
      }
      acc[type].push(notification);
      return acc;
    },
    {} as Record<string, DigestNotification[]>
  );
}

/**
 * Generate HTML digest email
 */
export function generateDigestEmailHtml(data: DigestEmailData): string {
  const grouped = groupNotificationsByType(data.notifications);
  const types = ["compliance", "payment", "system", "message"] as const;
  const digestLabel = data.digestType === "daily" ? "Daily" : "Weekly";

  let notificationsHtml = "";

  for (const type of types) {
    if (!grouped[type] || grouped[type].length === 0) continue;

    const typeNotifications = grouped[type];
    const color = getTypeColor(type);
    const icon = getTypeIcon(type);
    const label = getTypeLabel(type);

    notificationsHtml += `
      <div style="margin-bottom: 24px;">
        <div style="background-color: ${color}; color: white; padding: 12px 16px; border-radius: 6px 6px 0 0; font-weight: bold; font-size: 14px;">
          ${icon} ${label} (${typeNotifications.length})
        </div>
        <div style="border: 1px solid #E5E7EB; border-top: none; border-radius: 0 0 6px 6px; overflow: hidden;">
          ${typeNotifications
            .map(
              (notification, idx) => `
            <div style="padding: 16px; border-bottom: ${idx < typeNotifications.length - 1 ? "1px solid #E5E7EB" : "none"}; background-color: ${idx % 2 === 0 ? "#FFFFFF" : "#F9FAFB"};">
              <div style="display: flex; justify-content: space-between; align-items: start; margin-bottom: 8px;">
                <h3 style="margin: 0; font-size: 14px; font-weight: 600; color: #111827; flex: 1;">
                  ${escapeHtml(notification.title)}
                </h3>
                <span style="background-color: ${getPriorityColor(notification.priority)}; color: white; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; white-space: nowrap; margin-left: 8px;">
                  ${notification.priority.toUpperCase()}
                </span>
              </div>
              ${notification.description ? `<p style="margin: 0 0 8px 0; font-size: 13px; color: #6B7280; line-height: 1.5;">${escapeHtml(notification.description)}</p>` : ""}
              <p style="margin: 0; font-size: 12px; color: #9CA3AF;">
                ${formatDate(notification.createdAt)}
              </p>
            </div>
          `
            )
            .join("")}
        </div>
      </div>
    `;
  }

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${digestLabel} Notification Digest</title>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', sans-serif;
          line-height: 1.6;
          color: #333;
          background-color: #F3F4F6;
          margin: 0;
          padding: 0;
        }
        .container {
          max-width: 600px;
          margin: 0 auto;
          background-color: #FFFFFF;
          border-radius: 8px;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
        }
        .header {
          background: linear-gradient(135deg, #667EEA 0%, #764BA2 100%);
          color: white;
          padding: 32px 24px;
          text-align: center;
        }
        .header h1 {
          margin: 0 0 8px 0;
          font-size: 24px;
          font-weight: 700;
        }
        .header p {
          margin: 0;
          font-size: 14px;
          opacity: 0.9;
        }
        .content {
          padding: 32px 24px;
        }
        .greeting {
          margin-bottom: 24px;
          font-size: 14px;
          color: #374151;
        }
        .footer {
          background-color: #F9FAFB;
          padding: 24px;
          border-top: 1px solid #E5E7EB;
          font-size: 12px;
          color: #6B7280;
          text-align: center;
        }
        .footer-links {
          margin-bottom: 16px;
        }
        .footer-links a {
          color: #667EEA;
          text-decoration: none;
          margin: 0 12px;
        }
        .footer-links a:hover {
          text-decoration: underline;
        }
        .cta-button {
          display: inline-block;
          background-color: #667EEA;
          color: white;
          padding: 12px 24px;
          border-radius: 6px;
          text-decoration: none;
          font-weight: 600;
          margin-top: 16px;
          margin-bottom: 24px;
        }
        .cta-button:hover {
          background-color: #5568D3;
        }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>📬 ${digestLabel} Digest</h1>
          <p>Your notification summary from Lend Automate</p>
        </div>

        <div class="content">
          <div class="greeting">
            <p>Hi ${escapeHtml(data.userName)},</p>
            <p>Here's your ${digestLabel.toLowerCase()} summary of ${data.notifications.length} notification${data.notifications.length !== 1 ? "s" : ""}:</p>
          </div>

          ${notificationsHtml}

          <a href="${data.viewAllUrl}" class="cta-button">View All Notifications →</a>

          <div style="background-color: #F0F9FF; border-left: 4px solid #0891B2; padding: 16px; border-radius: 4px; margin-top: 24px;">
            <p style="margin: 0; font-size: 13px; color: #0C4A6E;">
              <strong>Tip:</strong> You can customize your notification preferences, including digest frequency and notification types, in your account settings.
            </p>
          </div>
        </div>

        <div class="footer">
          <div class="footer-links">
            <a href="${data.preferencesUrl}">Notification Preferences</a>
            <a href="${data.unsubscribeUrl}">Unsubscribe</a>
          </div>
          <p style="margin: 0;">
            © ${new Date().getFullYear()} Lend Automate. All rights reserved.<br>
            This is an automated email. Please do not reply to this message.
          </p>
        </div>
      </div>
    </body>
    </html>
  `;
}

/**
 * Generate text digest email
 */
export function generateDigestEmailText(data: DigestEmailData): string {
  const grouped = groupNotificationsByType(data.notifications);
  const types = ["compliance", "payment", "system", "message"] as const;
  const digestLabel = data.digestType === "daily" ? "Daily" : "Weekly";

  let notificationsText = "";

  for (const type of types) {
    if (!grouped[type] || grouped[type].length === 0) continue;

    const typeNotifications = grouped[type];
    const label = getTypeLabel(type);

    notificationsText += `\n${label.toUpperCase()} (${typeNotifications.length})\n`;
    notificationsText += "─".repeat(50) + "\n";

    typeNotifications.forEach((notification, idx) => {
      notificationsText += `\n${idx + 1}. ${notification.title}\n`;
      if (notification.description) {
        notificationsText += `   ${notification.description}\n`;
      }
      notificationsText += `   Priority: ${notification.priority.toUpperCase()}\n`;
      notificationsText += `   Time: ${formatDate(notification.createdAt)}\n`;
    });
  }

  return `
${digestLabel} Notification Digest
Lend Automate
${"=".repeat(50)}

Hi ${data.userName},

Here's your ${digestLabel.toLowerCase()} summary of ${data.notifications.length} notification${data.notifications.length !== 1 ? "s" : ""}:
${notificationsText}

View All Notifications:
${data.viewAllUrl}

Manage Your Preferences:
${data.preferencesUrl}

Unsubscribe:
${data.unsubscribeUrl}

---
© ${new Date().getFullYear()} Lend Automate. All rights reserved.
This is an automated email. Please do not reply to this message.
  `.trim();
}

/**
 * Escape HTML special characters
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  };
  return text.replace(/[&<>"']/g, char => map[char]);
}
