export const HELP_CONTENT = {
  investorStatements: {
    title: 'Investor Statements Help',
    content: `
      <h3>Overview</h3>
      <p>The Investor Statements page allows you to view, download, and manage your investment statements from LendAutomate.</p>
      
      <h3>Key Features</h3>
      <h4>Statement List</h4>
      <ul>
        <li><strong>View All Statements</strong> - Browse all statements issued to your account</li>
        <li><strong>Filter by Fund</strong> - Select a specific fund to view statements for that fund only</li>
        <li><strong>Filter by Date Range</strong> - Use the date picker to view statements from a specific period</li>
        <li><strong>Sort Options</strong> - Click column headers to sort by date, fund, or status</li>
      </ul>
      
      <h4>Statement Details</h4>
      <ul>
        <li><strong>Download PDF</strong> - Click the download icon to save a statement to your computer</li>
        <li><strong>View Online</strong> - Click the statement row to view full details</li>
      </ul>
      
      <h3>Common Tasks</h3>
      <h4>How to Download a Statement</h4>
      <ol>
        <li>Find the statement in the list</li>
        <li>Click the download icon (📥) on the right side</li>
        <li>Select your preferred format (PDF or CSV)</li>
        <li>The file will download to your computer</li>
      </ol>
      
      <h3>Troubleshooting</h3>
      <p>If you can't see your statements, check that you have selected the correct fund and verify the date range includes the statement period.</p>
    `,
  },
  statementGeneration: {
    title: 'Statement Generation Help',
    content: `
      <h3>Overview</h3>
      <p>The Statement Generation page is for administrators to create, schedule, and send investor statements.</p>
      
      <h3>Key Features</h3>
      <h4>Manual Generation</h4>
      <p>Generate statements on-demand for specific funds and date ranges.</p>
      <ol>
        <li>Select the fund from the dropdown menu</li>
        <li>Choose the statement period (start and end dates)</li>
        <li>Select which investors to include</li>
        <li>Click "Generate Statements"</li>
        <li>Monitor the progress bar as statements are generated</li>
      </ol>
      
      <h4>Scheduled Generation</h4>
      <p>Set up automatic statement generation on a recurring schedule.</p>
      <ol>
        <li>Click the "Schedules" tab</li>
        <li>Click "Create New Schedule"</li>
        <li>Select the fund and frequency</li>
        <li>Choose the day of the month to generate statements</li>
        <li>Enable email delivery to automatically send statements</li>
        <li>Click "Save Schedule"</li>
      </ol>
      
      <h3>Best Practices</h3>
      <ul>
        <li><strong>Timing:</strong> Generate statements at the end of each reporting period</li>
        <li><strong>Testing:</strong> Generate a test statement and review it for accuracy</li>
        <li><strong>Frequency:</strong> Most investors expect statements quarterly or annually</li>
      </ul>
    `,
  },
  deliveryAnalytics: {
    title: 'Delivery Analytics Help',
    content: `
      <h3>Overview</h3>
      <p>The Delivery Analytics dashboard provides insights into statement delivery performance and investor engagement.</p>
      
      <h3>Key Metrics</h3>
      <h4>Delivery Summary</h4>
      <ul>
        <li><strong>Statements Sent</strong> - Total number of statements delivered</li>
        <li><strong>Viewed Rate</strong> - Percentage of statements opened by investors</li>
        <li><strong>Success Rate</strong> - Percentage of statements successfully delivered</li>
        <li><strong>Avg Delivery Time</strong> - Average time from generation to delivery</li>
      </ul>
      
      <h3>Understanding the Charts</h3>
      <h4>Delivery Trend Chart</h4>
      <p>Shows statement delivery performance over time with three data series:</p>
      <ul>
        <li><strong>Sent (Blue Line)</strong> - Total statements sent each day</li>
        <li><strong>Viewed (Green Line)</strong> - Statements opened by investors each day</li>
        <li><strong>Failed (Red Line)</strong> - Failed deliveries each day</li>
      </ul>
      
      <h4>Fund Comparison Chart</h4>
      <p>Compares delivery performance across different funds showing sent, viewed, and failed counts.</p>
      
      <h3>Filtering and Analysis</h3>
      <p>Use the date range picker to analyze different periods (Last 7 Days, Last 30 Days, Last 90 Days, or Custom Range).</p>
      
      <h3>Troubleshooting</h3>
      <p>If no data is showing, verify the date range includes statement delivery activity and check that statements have been generated and sent.</p>
    `,
  },
};
