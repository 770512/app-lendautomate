/**
 * Email Templates for Loan Modifications
 * 
 * Provides HTML email templates for:
 * - Modification approval notifications
 * - Payment reminders for restructuring plans
 * - Restructuring plan confirmations
 * - Refinancing notifications
 */

export interface EmailTemplateVariables {
  investorName: string;
  fundName: string;
  loanId: string;
  borrowerName: string;
  modificationDate: string;
  effectiveDate: string;
  originalRate?: number;
  newRate?: number;
  originalPayment?: number;
  newPayment?: number;
  interestSavings?: number;
  planType?: string;
  paymentAmount?: number;
  dueDate?: string;
  totalPayments?: number;
  balloonAmount?: number;
  supportEmail: string;
  supportPhone: string;
}

/**
 * Modification Approval Email Template
 * Sent to investors when their loan modification has been approved
 */
export function getModificationApprovalTemplate(vars: EmailTemplateVariables): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #2c3e50; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
    .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
    .footer { background-color: #ecf0f1; padding: 15px; text-align: center; font-size: 12px; border-radius: 0 0 5px 5px; }
    .highlight { background-color: #e8f4f8; padding: 15px; border-left: 4px solid #3498db; margin: 15px 0; }
    .comparison { display: flex; justify-content: space-around; margin: 20px 0; }
    .comparison-item { text-align: center; }
    .comparison-label { font-size: 12px; color: #666; margin-bottom: 5px; }
    .comparison-value { font-size: 18px; font-weight: bold; color: #2c3e50; }
    .button { display: inline-block; background-color: #27ae60; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; margin-top: 15px; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #ecf0f1; font-weight: bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Loan Modification Approved ✓</h1>
      <p>Your requested loan modification has been approved</p>
    </div>
    
    <div class="content">
      <p>Dear ${vars.investorName},</p>
      
      <p>We are pleased to inform you that your loan modification request for <strong>${vars.loanId}</strong> has been approved and will become effective on <strong>${vars.effectiveDate}</strong>.</p>
      
      <div class="highlight">
        <h3>Modification Summary</h3>
        <table>
          <tr>
            <th>Detail</th>
            <th>Value</th>
          </tr>
          <tr>
            <td>Loan ID</td>
            <td>${vars.loanId}</td>
          </tr>
          <tr>
            <td>Borrower Name</td>
            <td>${vars.borrowerName}</td>
          </tr>
          <tr>
            <td>Fund</td>
            <td>${vars.fundName}</td>
          </tr>
          <tr>
            <td>Approval Date</td>
            <td>${vars.modificationDate}</td>
          </tr>
          <tr>
            <td>Effective Date</td>
            <td>${vars.effectiveDate}</td>
          </tr>
        </table>
      </div>
      
      ${vars.originalRate && vars.newRate ? `
      <h3>Interest Rate Modification</h3>
      <div class="comparison">
        <div class="comparison-item">
          <div class="comparison-label">Previous Rate</div>
          <div class="comparison-value">${vars.originalRate}%</div>
        </div>
        <div style="font-size: 24px; color: #27ae60; font-weight: bold;">→</div>
        <div class="comparison-item">
          <div class="comparison-label">New Rate</div>
          <div class="comparison-value">${vars.newRate}%</div>
        </div>
      </div>
      ` : ''}
      
      ${vars.originalPayment && vars.newPayment ? `
      <h3>Payment Modification</h3>
      <div class="comparison">
        <div class="comparison-item">
          <div class="comparison-label">Previous Payment</div>
          <div class="comparison-value">$${vars.originalPayment.toLocaleString()}</div>
        </div>
        <div style="font-size: 24px; color: #27ae60; font-weight: bold;">→</div>
        <div class="comparison-item">
          <div class="comparison-label">New Payment</div>
          <div class="comparison-value">$${vars.newPayment.toLocaleString()}</div>
        </div>
      </div>
      ` : ''}
      
      ${vars.interestSavings ? `
      <div class="highlight">
        <h3>Estimated Interest Savings</h3>
        <p style="font-size: 18px; color: #27ae60; font-weight: bold;">$${vars.interestSavings.toLocaleString()}</p>
        <p>Over the life of the loan</p>
      </div>
      ` : ''}
      
      <h3>Next Steps</h3>
      <ul>
        <li>The modification will take effect on ${vars.effectiveDate}</li>
        <li>Your next payment under the new terms will be due on your regular payment date</li>
        <li>You will receive updated loan documents via email</li>
        <li>Log in to your investor portal to view full modification details</li>
      </ul>
      
      <p>If you have any questions about this modification, please don't hesitate to contact us.</p>
      
      <p>Best regards,<br><strong>${vars.fundName}</strong></p>
    </div>
    
    <div class="footer">
      <p>Questions? Contact us at ${vars.supportEmail} or ${vars.supportPhone}</p>
      <p>© 2026 LendAutomate. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Restructuring Plan Confirmation Email Template
 * Sent to investors when a restructuring plan (forbearance, deferment, payment plan) is created
 */
export function getRestructuringPlanTemplate(vars: EmailTemplateVariables): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #2c3e50; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
    .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
    .footer { background-color: #ecf0f1; padding: 15px; text-align: center; font-size: 12px; border-radius: 0 0 5px 5px; }
    .highlight { background-color: #e8f4f8; padding: 15px; border-left: 4px solid #3498db; margin: 15px 0; }
    .warning { background-color: #fff3cd; padding: 15px; border-left: 4px solid #ffc107; margin: 15px 0; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #ecf0f1; font-weight: bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>${vars.planType === 'forbearance' ? 'Forbearance Plan' : vars.planType === 'deferment' ? 'Deferment Plan' : 'Payment Plan'} Confirmed</h1>
      <p>Your loan restructuring plan has been established</p>
    </div>
    
    <div class="content">
      <p>Dear ${vars.investorName},</p>
      
      <p>A ${vars.planType === 'forbearance' ? 'forbearance' : vars.planType === 'deferment' ? 'deferment' : 'payment'} plan has been established for loan <strong>${vars.loanId}</strong>.</p>
      
      <div class="highlight">
        <h3>Plan Details</h3>
        <table>
          <tr>
            <th>Detail</th>
            <th>Value</th>
          </tr>
          <tr>
            <td>Loan ID</td>
            <td>${vars.loanId}</td>
          </tr>
          <tr>
            <td>Plan Type</td>
            <td>${vars.planType === 'forbearance' ? 'Forbearance' : vars.planType === 'deferment' ? 'Deferment' : 'Payment Plan'}</td>
          </tr>
          <tr>
            <td>Effective Date</td>
            <td>${vars.effectiveDate}</td>
          </tr>
          <tr>
            <td>Monthly Payment</td>
            <td>$${vars.paymentAmount?.toLocaleString() || '0'}</td>
          </tr>
          <tr>
            <td>Total Payments</td>
            <td>${vars.totalPayments || 'N/A'}</td>
          </tr>
          ${vars.balloonAmount ? `
          <tr>
            <td>Balloon Payment</td>
            <td>$${vars.balloonAmount.toLocaleString()}</td>
          </tr>
          ` : ''}
        </table>
      </div>
      
      <div class="warning">
        <h3>Important Information</h3>
        <ul>
          <li>Payments are due on the dates specified in your payment schedule</li>
          <li>Late payments may result in additional fees or plan cancellation</li>
          <li>You can view your complete payment schedule in your investor portal</li>
          <li>If you anticipate difficulty making a payment, contact us immediately</li>
        </ul>
      </div>
      
      <h3>Payment Schedule</h3>
      <p>Your first payment under this plan is due on <strong>${vars.dueDate}</strong>.</p>
      <p>A detailed payment schedule has been attached to this email. You can also view it anytime in your investor portal.</p>
      
      <h3>Questions?</h3>
      <p>If you have any questions about your restructuring plan or need assistance, please contact us:</p>
      <p>
        Email: ${vars.supportEmail}<br>
        Phone: ${vars.supportPhone}
      </p>
      
      <p>Best regards,<br><strong>${vars.fundName}</strong></p>
    </div>
    
    <div class="footer">
      <p>© 2026 LendAutomate. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Payment Reminder Email Template
 * Sent to investors as a reminder for upcoming payments in restructuring plans
 */
export function getPaymentReminderTemplate(vars: EmailTemplateVariables): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #2c3e50; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
    .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
    .footer { background-color: #ecf0f1; padding: 15px; text-align: center; font-size: 12px; border-radius: 0 0 5px 5px; }
    .payment-box { background-color: #e8f4f8; padding: 20px; border-left: 4px solid #3498db; margin: 20px 0; text-align: center; }
    .payment-amount { font-size: 32px; font-weight: bold; color: #2c3e50; }
    .payment-due { font-size: 14px; color: #666; margin-top: 10px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Payment Reminder</h1>
      <p>Your payment is due soon</p>
    </div>
    
    <div class="content">
      <p>Dear ${vars.investorName},</p>
      
      <p>This is a friendly reminder that a payment is due on your restructuring plan for loan <strong>${vars.loanId}</strong>.</p>
      
      <div class="payment-box">
        <div class="payment-amount">$${vars.paymentAmount?.toLocaleString() || '0'}</div>
        <div class="payment-due">Due: ${vars.dueDate}</div>
      </div>
      
      <h3>Payment Details</h3>
      <ul>
        <li><strong>Loan ID:</strong> ${vars.loanId}</li>
        <li><strong>Amount Due:</strong> $${vars.paymentAmount?.toLocaleString() || '0'}</li>
        <li><strong>Due Date:</strong> ${vars.dueDate}</li>
        <li><strong>Borrower:</strong> ${vars.borrowerName}</li>
      </ul>
      
      <h3>How to Make Your Payment</h3>
      <p>You can make your payment through your investor portal or by contacting us directly.</p>
      
      <p>If you have already made this payment, please disregard this reminder. Thank you!</p>
      
      <p>Best regards,<br><strong>${vars.fundName}</strong></p>
    </div>
    
    <div class="footer">
      <p>Questions? Contact us at ${vars.supportEmail} or ${vars.supportPhone}</p>
      <p>© 2026 LendAutomate. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `;
}

/**
 * Refinancing Notification Email Template
 * Sent to investors when a loan is refinanced
 */
export function getRefinancingNotificationTemplate(vars: EmailTemplateVariables): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background-color: #2c3e50; color: white; padding: 20px; border-radius: 5px 5px 0 0; }
    .content { background-color: #f9f9f9; padding: 20px; border: 1px solid #ddd; }
    .footer { background-color: #ecf0f1; padding: 15px; text-align: center; font-size: 12px; border-radius: 0 0 5px 5px; }
    .highlight { background-color: #e8f4f8; padding: 15px; border-left: 4px solid #3498db; margin: 15px 0; }
    table { width: 100%; border-collapse: collapse; margin: 15px 0; }
    th, td { padding: 10px; text-align: left; border-bottom: 1px solid #ddd; }
    th { background-color: #ecf0f1; font-weight: bold; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Loan Refinanced</h1>
      <p>Your loan has been successfully refinanced</p>
    </div>
    
    <div class="content">
      <p>Dear ${vars.investorName},</p>
      
      <p>We are pleased to inform you that loan <strong>${vars.loanId}</strong> for borrower <strong>${vars.borrowerName}</strong> has been successfully refinanced.</p>
      
      <div class="highlight">
        <h3>Refinancing Summary</h3>
        <table>
          <tr>
            <th>Detail</th>
            <th>Previous Loan</th>
            <th>New Loan</th>
          </tr>
          <tr>
            <td>Interest Rate</td>
            <td>${vars.originalRate}%</td>
            <td>${vars.newRate}%</td>
          </tr>
          <tr>
            <td>Monthly Payment</td>
            <td>$${vars.originalPayment?.toLocaleString() || 'N/A'}</td>
            <td>$${vars.newPayment?.toLocaleString() || 'N/A'}</td>
          </tr>
          <tr>
            <td>Effective Date</td>
            <td colspan="2">${vars.effectiveDate}</td>
          </tr>
        </table>
      </div>
      
      ${vars.interestSavings ? `
      <div class="highlight">
        <h3>Estimated Savings</h3>
        <p style="font-size: 18px; color: #27ae60; font-weight: bold;">$${vars.interestSavings.toLocaleString()}</p>
        <p>Total interest savings over the life of the new loan</p>
      </div>
      ` : ''}
      
      <h3>What Happens Next</h3>
      <ul>
        <li>The previous loan has been paid off with proceeds from the new loan</li>
        <li>Your investment is now secured by the new loan</li>
        <li>Your next payment will be based on the new loan terms</li>
        <li>Updated loan documents will be sent separately</li>
      </ul>
      
      <p>Thank you for your continued investment in ${vars.fundName}. If you have any questions, please don't hesitate to contact us.</p>
      
      <p>Best regards,<br><strong>${vars.fundName}</strong></p>
    </div>
    
    <div class="footer">
      <p>Questions? Contact us at ${vars.supportEmail} or ${vars.supportPhone}</p>
      <p>© 2026 LendAutomate. All rights reserved.</p>
    </div>
  </div>
</body>
</html>
  `;
}
