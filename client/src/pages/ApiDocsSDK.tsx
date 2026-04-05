import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';

interface CodeExample {
  title: string;
  description: string;
  code: string;
  language: string;
}

const pythonExamples: CodeExample[] = [
  {
    title: 'Authentication',
    description: 'Initialize the Python SDK with your API key',
    language: 'python',
    code: `from lendautomate import LendAutomate

# Initialize client
client = LendAutomate(api_key='your_api_key_here')

# Verify authentication
user = client.auth.get_current_user()
print(f"Authenticated as: {user.name}")`,
  },
  {
    title: 'List Deals',
    description: 'Retrieve all deals with pagination and filtering',
    language: 'python',
    code: `# List all deals
deals = client.deals.list(page=1, limit=20)

for deal in deals.items:
    print(f"Deal: {deal.borrower_name} - {deal.loan_amount}")

# Filter by status
active_deals = client.deals.list(status='active')

# Get total count
print(f"Total deals: {deals.total}")`,
  },
  {
    title: 'Create Deal',
    description: 'Create a new deal in the system',
    language: 'python',
    code: `# Create a new deal
deal = client.deals.create(
    borrower_name='John Doe',
    loan_amount=500000,
    property_address='123 Main St, San Francisco, CA 94102',
    loan_term_months=360,
    interest_rate=6.5,
    loan_type='fix_and_flip'
)

print(f"Deal created: {deal.id}")
print(f"Status: {deal.status}")`,
  },
  {
    title: 'Record Payment',
    description: 'Record a payment against a loan',
    language: 'python',
    code: `from datetime import date

# Record a payment
payment = client.loans.record_payment(
    loan_id='loan_123',
    amount=5000.00,
    date=date.today(),
    payment_type='principal_and_interest',
    reference='Check #1234'
)

print(f"Payment recorded: {payment.id}")
print(f"New balance: {payment.new_balance}")`,
  },
  {
    title: 'Error Handling',
    description: 'Handle API errors gracefully',
    language: 'python',
    code: `from lendautomate.exceptions import (
    AuthenticationError,
    NotFoundError,
    ValidationError,
    RateLimitError
)

try:
    deal = client.deals.get('invalid_id')
except NotFoundError:
    print("Deal not found")
except AuthenticationError:
    print("Invalid API key")
except RateLimitError:
    print("Rate limit exceeded. Retry after 60 seconds")
except ValidationError as e:
    print(f"Validation error: {e.message}")`,
  },
];

const nodeExamples: CodeExample[] = [
  {
    title: 'Installation & Setup',
    description: 'Install and initialize the Node.js SDK',
    language: 'javascript',
    code: `// Install via npm
// npm install @lendautomate/sdk

const { LendAutomate } = require('@lendautomate/sdk');

// Initialize client
const client = new LendAutomate({
  apiKey: 'your_api_key_here'
});

// Verify authentication
client.auth.getCurrentUser().then(user => {
  console.log(\`Authenticated as: \${user.name}\`);
});`,
  },
  {
    title: 'List Deals (Async/Await)',
    description: 'Retrieve deals using async/await',
    language: 'javascript',
    code: `async function listDeals() {
  try {
    const deals = await client.deals.list({
      page: 1,
      limit: 20,
      status: 'active'
    });

    console.log(\`Total deals: \${deals.total}\`);
    
    deals.items.forEach(deal => {
      console.log(\`\${deal.borrowerName} - $\${deal.loanAmount}\`);
    });
  } catch (error) {
    console.error('Error fetching deals:', error.message);
  }
}

listDeals();`,
  },
  {
    title: 'Create Deal',
    description: 'Create a new deal programmatically',
    language: 'javascript',
    code: `async function createDeal() {
  const deal = await client.deals.create({
    borrowerName: 'Jane Smith',
    loanAmount: 750000,
    propertyAddress: '456 Oak Ave, Los Angeles, CA 90001',
    loanTermMonths: 360,
    interestRate: 6.75,
    loanType: 'bridge_loan'
  });

  console.log(\`Deal created: \${deal.id}\`);
  console.log(\`Status: \${deal.status}\`);
  
  return deal;
}`,
  },
  {
    title: 'Record Payment',
    description: 'Record a payment using promises',
    language: 'javascript',
    code: `client.loans.recordPayment({
  loanId: 'loan_456',
  amount: 7500.00,
  date: new Date(),
  paymentType: 'principal_and_interest',
  reference: 'ACH Transfer #5678'
})
.then(payment => {
  console.log(\`Payment recorded: \${payment.id}\`);
  console.log(\`New balance: $\${payment.newBalance}\`);
})
.catch(error => {
  console.error(\`Error recording payment: \${error.message}\`);
});`,
  },
  {
    title: 'Pagination & Filtering',
    description: 'Handle pagination and advanced filtering',
    language: 'javascript',
    code: `async function getAllDeals() {
  let allDeals = [];
  let page = 1;
  let hasMore = true;

  while (hasMore) {
    const response = await client.deals.list({
      page,
      limit: 50,
      status: 'active'
    });

    allDeals = allDeals.concat(response.items);
    hasMore = page * 50 < response.total;
    page++;
  }

  console.log(\`Fetched \${allDeals.length} deals\`);
  return allDeals;
}`,
  },
];

const restClientExamples: CodeExample[] = [
  {
    title: 'Postman Collection',
    description: 'Import pre-configured Postman collection',
    language: 'json',
    code: `{
  "info": {
    "name": "Lend Automate API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "auth": {
    "type": "bearer",
    "bearer": [
      {
        "key": "token",
        "value": "{{api_key}}",
        "type": "string"
      }
    ]
  },
  "item": [
    {
      "name": "Deals",
      "item": [
        {
          "name": "List Deals",
          "request": {
            "method": "GET",
            "url": "{{base_url}}/deals?page=1&limit=20"
          }
        }
      ]
    }
  ]
}`,
  },
  {
    title: 'cURL Examples',
    description: 'Common cURL commands for API testing',
    language: 'bash',
    code: `# List deals
curl -X GET https://api.lendautomate.com/v1/deals \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json"

# Create deal
curl -X POST https://api.lendautomate.com/v1/deals \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "borrowerName": "John Doe",
    "loanAmount": 500000,
    "propertyAddress": "123 Main St"
  }'

# Record payment
curl -X POST https://api.lendautomate.com/v1/loans/loan_123/payments \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 5000,
    "date": "2026-04-05"
  }'`,
  },
  {
    title: 'Thunder Client',
    description: 'VS Code Thunder Client configuration',
    language: 'json',
    code: `{
  "clientName": "Thunder Client",
  "dateExported": "2026-04-05T00:00:00.000Z",
  "version": "1.1",
  "folders": [],
  "requests": [
    {
      "name": "List Deals",
      "method": "GET",
      "url": "https://api.lendautomate.com/v1/deals",
      "headers": {
        "Authorization": "Bearer {{api_key}}",
        "Content-Type": "application/json"
      },
      "params": [
        { "name": "page", "value": "1" },
        { "name": "limit", "value": "20" }
      ]
    }
  ]
}`,
  },
];

export default function ApiDocsSDK() {
  const [copied, setCopied] = useState<string | null>(null);

  const copyCode = (code: string, title: string) => {
    navigator.clipboard.writeText(code);
    setCopied(title);
    toast.success('Code copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  const CodeBlock = ({ example }: { example: CodeExample }) => (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div>
          <h4 className="font-semibold text-sm">{example.title}</h4>
          <p className="text-xs text-muted-foreground">{example.description}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => copyCode(example.code, example.title)}
          className="text-xs"
        >
          <Copy className="w-3 h-3 mr-1" />
          {copied === example.title ? 'Copied!' : 'Copy'}
        </Button>
      </div>
      <div className="bg-slate-900 text-slate-100 p-4 rounded-md overflow-auto max-h-64">
        <pre className="text-xs font-mono whitespace-pre-wrap">{example.code}</pre>
      </div>
    </div>
  );

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">SDK & Library Examples</h1>
        <p className="text-muted-foreground">
          Integrate with Lend Automate using our official SDKs or REST clients
        </p>
      </div>

      <Tabs defaultValue="python" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="python">Python SDK</TabsTrigger>
          <TabsTrigger value="nodejs">Node.js SDK</TabsTrigger>
          <TabsTrigger value="rest">REST Clients</TabsTrigger>
        </TabsList>

        <TabsContent value="python" className="space-y-4 mt-6">
          <Card className="p-4 bg-blue-50 border-blue-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Python SDK</h3>
                <p className="text-sm text-muted-foreground">
                  Official Python library for Lend Automate API
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyCode('pip install lendautomate', 'pip install')}
              >
                <Copy className="w-3 h-3 mr-1" />
                Copy Install
              </Button>
            </div>
            <div className="mt-3 bg-white p-3 rounded font-mono text-sm">
              pip install lendautomate
            </div>
            <div className="mt-3 flex gap-2">
              <Button
                variant="link"
                size="sm"
                className="text-xs"
                onClick={() => window.open('https://github.com/lendautomate/python-sdk', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                GitHub Repository
              </Button>
              <Button
                variant="link"
                size="sm"
                className="text-xs"
                onClick={() => window.open('https://docs.lendautomate.com/python', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Full Documentation
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            {pythonExamples.map((example) => (
              <CodeBlock key={example.title} example={example} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="nodejs" className="space-y-4 mt-6">
          <Card className="p-4 bg-green-50 border-green-200">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold">Node.js SDK</h3>
                <p className="text-sm text-muted-foreground">
                  Official Node.js library for Lend Automate API
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => copyCode('npm install @lendautomate/sdk', 'npm install')}
              >
                <Copy className="w-3 h-3 mr-1" />
                Copy Install
              </Button>
            </div>
            <div className="mt-3 bg-white p-3 rounded font-mono text-sm">
              npm install @lendautomate/sdk
            </div>
            <div className="mt-3 flex gap-2">
              <Button
                variant="link"
                size="sm"
                className="text-xs"
                onClick={() => window.open('https://github.com/lendautomate/nodejs-sdk', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                GitHub Repository
              </Button>
              <Button
                variant="link"
                size="sm"
                className="text-xs"
                onClick={() => window.open('https://docs.lendautomate.com/nodejs', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Full Documentation
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            {nodeExamples.map((example) => (
              <CodeBlock key={example.title} example={example} />
            ))}
          </div>
        </TabsContent>

        <TabsContent value="rest" className="space-y-4 mt-6">
          <Card className="p-4 bg-purple-50 border-purple-200">
            <h3 className="font-semibold">REST Clients & Tools</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Use your favorite REST client to interact with the API
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3">
              <Button
                variant="outline"
                className="text-xs"
                onClick={() => window.open('https://www.postman.com/', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Postman
              </Button>
              <Button
                variant="outline"
                className="text-xs"
                onClick={() => window.open('https://insomnia.rest/', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Insomnia
              </Button>
              <Button
                variant="outline"
                className="text-xs"
                onClick={() => window.open('https://www.thunderclient.com/', '_blank')}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                Thunder Client
              </Button>
            </div>
          </Card>

          <div className="space-y-4">
            {restClientExamples.map((example) => (
              <CodeBlock key={example.title} example={example} />
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {/* Quick Reference */}
      <Card className="p-6 bg-gradient-to-r from-slate-50 to-slate-100">
        <h3 className="text-lg font-semibold mb-4">Quick Reference</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h4 className="font-semibold text-sm mb-2">Base URL</h4>
            <code className="bg-white p-2 rounded text-xs font-mono">
              https://api.lendautomate.com/v1
            </code>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-2">Authentication</h4>
            <code className="bg-white p-2 rounded text-xs font-mono">
              Authorization: Bearer YOUR_API_KEY
            </code>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-2">Rate Limit</h4>
            <p className="text-sm">1000 requests per hour per API key</p>
          </div>
          <div>
            <h4 className="font-semibold text-sm mb-2">Response Format</h4>
            <p className="text-sm">JSON with ISO 8601 timestamps</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
