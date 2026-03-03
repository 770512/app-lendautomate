# Statement Generation Help Guide

## Overview
The Statement Generation page is for administrators to create, schedule, and send investor statements. This tool streamlines the process of distributing periodic statements to all investors.

## Key Features

### Manual Generation
Generate statements on-demand for specific funds and date ranges. This is useful for creating statements outside of your regular schedule or for specific investor requests.

**Steps to Generate Statements:**
1. Select the fund from the dropdown menu
2. Choose the statement period (start and end dates)
3. Select which investors to include (all or specific investors)
4. Click "Generate Statements"
5. Monitor the progress bar as statements are generated
6. Once complete, choose to download or email the statements

### Scheduled Generation
Set up automatic statement generation on a recurring schedule. This ensures investors receive statements regularly without manual intervention.

**Steps to Create a Schedule:**
1. Click the "Schedules" tab
2. Click "Create New Schedule"
3. Select the fund and frequency (monthly, quarterly, annually)
4. Choose the day of the month to generate statements
5. Select which investors to include
6. Enable email delivery to automatically send statements
7. Click "Save Schedule"

### Bulk Email Delivery
Send generated statements to multiple investors at once with progress tracking.

**Steps to Send Statements:**
1. Generate or select statements to send
2. Click "Send to Investors"
3. Select recipient investors (all or specific)
4. Choose email template
5. Click "Send All" to begin bulk delivery
6. Monitor progress bar showing sent/total count
7. View delivery status (sent, delivered, failed)

## Understanding the Tabs

### Manual Generation Tab
Create one-time statements for specific periods. Use this when you need to generate statements outside your regular schedule or for ad-hoc requests.

### Schedules Tab
View and manage recurring statement generation schedules. Create new schedules, edit existing ones, or disable schedules temporarily.

### History Tab
View all previously generated statements, including generation date, period, number of statements created, and delivery status.

## Best Practices

**Timing:** Generate statements at the end of each reporting period to ensure accurate data. For monthly statements, generate on the last business day of the month.

**Testing:** Before setting up automatic schedules, generate a test statement and review it for accuracy. Send a test email to yourself first.

**Frequency:** Most investors expect statements quarterly or annually. Monthly statements are common for large investors or high-activity funds.

**Email Templates:** Customize email templates to include fund-specific information and branding. Keep messages professional and concise.

## Troubleshooting

### Statements Failed to Generate
- Check that the fund has valid investor records
- Verify the date range is valid (start date before end date)
- Ensure sufficient data exists for the period
- Check system logs for specific error messages

### Email Delivery Failed
- Verify investor email addresses are correct in the system
- Check that email service is configured properly
- Review email template for formatting issues
- Resend failed statements individually

### Schedule Not Running
- Verify the schedule is enabled (not paused)
- Check that the scheduled date has passed
- Review system logs for cron job execution
- Contact support if schedule continues to fail

## Support
For technical issues or questions, contact support@lendautomate.com or call 1-800-LEND-AUTO.
