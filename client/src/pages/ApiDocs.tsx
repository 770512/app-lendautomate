import React, { useState } from 'react';
import { Copy, ChevronDown, ChevronUp, ExternalLink, Code2, Play, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'wouter';

interface Endpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  title: string;
  description: string;
  category: string;
  params?: Array<{ name: string; type: string; required: boolean; description: string }>;
  requestBody?: string;
  responseExample: string;
  curlExample: string;
  pythonExample: string;
  jsExample: string;
}

const endpoints: Endpoint[] = [
  {
    id: 'list-deals',
    method: 'GET',
    path: '/deals',
    title: 'List Deals',
    description: 'Retrieve all deals with optional filtering and pagination.',
    category: 'Deals',
    params: [
      { name: 'page', type: 'number', required: false, description: 'Page number (default: 1)' },
      { name: 'limit', type: 'number', required: false, description: 'Records per page (default: 20, max: 100)' },
      { name: 'status', type: 'string', required: false, description: 'Filter by status (active, funded, etc.)' },
      { name: 'borrowerName', type: 'string', required: false, description: 'Search by borrower name' },
    ],
    responseExample: JSON.stringify({
      success: true,
      data: [
        {
          id: 1,
          loanNumber: 'APP-001',
          status: 'funded',
          borrower: { firstName: 'James', lastName: 'Thornton', email: 'j.thornton@example.com' },
          loan: { amount: 650000, rate: 9.5, term: 12 },
        },
      ],
      pagination: { page: 1, limit: 20, total: 45, pages: 3 },
    }, null, 2),
    curlExample: `curl -X GET "https://api.lendautomate.com/v1/deals?page=1&limit=20" \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \\
  -H "Content-Type: application/json"`,
    pythonExample: `import requests

BASE_URL = "https://api.lendautomate.com/v1"
API_KEY = "YOUR_API_KEY_HERE"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

response = requests.get(
    f"{BASE_URL}/deals",
    headers=headers,
    params={"page": 1, "limit": 20}
)

if response.status_code == 200:
    deals = response.json()["data"]
    for deal in deals:
        print(f"Deal: {deal['loanNumber']}")`,
    jsExample: `const axios = require('axios');

const BASE_URL = 'https://api.lendautomate.com/v1';
const API_KEY = 'YOUR_API_KEY_HERE';

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Authorization': \`Bearer \${API_KEY}\`,
    'Content-Type': 'application/json'
  }
});

async function getDeals() {
  try {
    const response = await client.get('/deals', {
      params: { page: 1, limit: 20 }
    });
    console.log(response.data.data);
  } catch (error) {
    console.error(\`Error: \${error.response.status}\`);
  }
}`,
  },
  {
    id: 'create-deal',
    method: 'POST',
    path: '/deals',
    title: 'Create Deal',
    description: 'Create a new deal.',
    category: 'Deals',
    requestBody: JSON.stringify({
      borrowerFirstName: 'James',
      borrowerLastName: 'Thornton',
      borrowerEmail: 'j.thornton@example.com',
      propertyAddress: '1420 Sunset Blvd',
      propertyCity: 'Los Angeles',
      propertyState: 'CA',
      propertyZip: '90028',
      propertyType: 'sfr',
      propertyValue: '900000',
      productType: 'bridge_loan',
      loanAmount: '650000',
      interestRate: '9.5',
      termMonths: 12,
    }, null, 2),
    responseExample: JSON.stringify({
      success: true,
      data: {
        id: 46,
        loanNumber: 'APP-DEMO-046',
        status: 'application',
        borrower: { firstName: 'James', lastName: 'Thornton' },
      },
    }, null, 2),
    curlExample: `curl -X POST https://api.lendautomate.com/v1/deals \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \\
  -H "Content-Type: application/json" \\
  -d '{
    "borrowerFirstName": "James",
    "borrowerLastName": "Thornton",
    "propertyAddress": "1420 Sunset Blvd",
    "propertyCity": "Los Angeles",
    "propertyState": "CA",
    "propertyZip": "90028",
    "productType": "bridge_loan",
    "loanAmount": "650000"
  }'`,
    pythonExample: `import requests

BASE_URL = "https://api.lendautomate.com/v1"
API_KEY = "YOUR_API_KEY_HERE"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

deal_data = {
    "borrowerFirstName": "James",
    "borrowerLastName": "Thornton",
    "propertyAddress": "1420 Sunset Blvd",
    "propertyCity": "Los Angeles",
    "propertyState": "CA",
    "propertyZip": "90028",
    "productType": "bridge_loan",
    "loanAmount": "650000"
}

response = requests.post(
    f"{BASE_URL}/deals",
    headers=headers,
    json=deal_data
)

if response.status_code == 201:
    new_deal = response.json()["data"]
    print(f"Created deal: {new_deal['loanNumber']}")`,
    jsExample: `const axios = require('axios');

const BASE_URL = 'https://api.lendautomate.com/v1';
const API_KEY = 'YOUR_API_KEY_HERE';

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Authorization': \`Bearer \${API_KEY}\`,
    'Content-Type': 'application/json'
  }
});

async function createDeal() {
  try {
    const dealData = {
      borrowerFirstName: 'James',
      borrowerLastName: 'Thornton',
      propertyAddress: '1420 Sunset Blvd',
      propertyCity: 'Los Angeles',
      propertyState: 'CA',
      propertyZip: '90028',
      productType: 'bridge_loan',
      loanAmount: '650000'
    };
    
    const response = await client.post('/deals', dealData);
    console.log(\`Created deal: \${response.data.data.loanNumber}\`);
  } catch (error) {
    console.error(\`Error: \${error.response.status}\`);
  }
}`,
  },
  {
    id: 'record-payment',
    method: 'POST',
    path: '/loans/{loanId}/payments',
    title: 'Record Payment',
    description: 'Record a payment against a loan.',
    category: 'Loans',
    requestBody: JSON.stringify({
      amount: 5125,
      date: '2026-04-15',
      method: 'ach',
      reference: 'ACH-12345',
    }, null, 2),
    responseExample: JSON.stringify({
      success: true,
      data: {
        id: 1,
        loanId: 1,
        amount: 5125,
        date: '2026-04-15',
        status: 'applied',
        method: 'ach',
      },
    }, null, 2),
    curlExample: `curl -X POST https://api.lendautomate.com/v1/loans/1/payments \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \\
  -H "Content-Type: application/json" \\
  -d '{
    "amount": 5125,
    "date": "2026-04-15",
    "method": "ach",
    "reference": "ACH-12345"
  }'`,
    pythonExample: `import requests

BASE_URL = "https://api.lendautomate.com/v1"
API_KEY = "YOUR_API_KEY_HERE"
LOAN_ID = 1

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

payment_data = {
    "amount": 5125,
    "date": "2026-04-15",
    "method": "ach",
    "reference": "ACH-12345"
}

response = requests.post(
    f"{BASE_URL}/loans/{LOAN_ID}/payments",
    headers=headers,
    json=payment_data
)

if response.status_code == 201:
    payment = response.json()["data"]
    print(f"Recorded payment: \${payment['amount']}")`,
    jsExample: `const axios = require('axios');

const BASE_URL = 'https://api.lendautomate.com/v1';
const API_KEY = 'YOUR_API_KEY_HERE';
const LOAN_ID = 1;

const client = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Authorization': \`Bearer \${API_KEY}\`,
    'Content-Type': 'application/json'
  }
});

async function recordPayment() {
  try {
    const paymentData = {
      amount: 5125,
      date: '2026-04-15',
      method: 'ach',
      reference: 'ACH-12345'
    };
    
    const response = await client.post(\`/loans/\${LOAN_ID}/payments\`, paymentData);
    console.log(\`Recorded payment: \$\${response.data.data.amount}\`);
  } catch (error) {
    console.error(\`Error: \${error.response.status}\`);
  }
}`,
  },
  {
    id: 'list-collections',
    method: 'GET',
    path: '/collections',
    title: 'List Collections Cases',
    description: 'Retrieve all collections cases with filtering and pagination.',
    category: 'Collections',
    params: [
      { name: 'page', type: 'number', required: false, description: 'Page number (default: 1)' },
      { name: 'limit', type: 'number', required: false, description: 'Records per page (default: 20)' },
      { name: 'status', type: 'string', required: false, description: 'Filter by status (active, resolved)' },
    ],
    responseExample: JSON.stringify({
      success: true,
      data: [
        {
          id: 1,
          loanId: 5,
          status: 'active',
          daysDelinquent: 45,
          assignedAgent: 'David Patel',
          lastActivity: '2026-04-03T10:30:00Z',
        },
      ],
      pagination: { page: 1, limit: 20, total: 12, pages: 1 },
    }, null, 2),
    curlExample: `curl -X GET "https://api.lendautomate.com/v1/collections?status=active" \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE"`,
    pythonExample: `import requests

response = requests.get(
    "https://api.lendautomate.com/v1/collections",
    headers={"Authorization": f"Bearer {API_KEY}"},
    params={"status": "active"}
)
print(response.json()["data"])`,
    jsExample: `const response = await client.get('/collections', {
  params: { status: 'active' }
});
console.log(response.data.data);`,
  },
  {
    id: 'list-funds',
    method: 'GET',
    path: '/funds',
    title: 'List Funds',
    description: 'Retrieve all investment funds.',
    category: 'Funds',
    params: [
      { name: 'page', type: 'number', required: false, description: 'Page number' },
      { name: 'status', type: 'string', required: false, description: 'Filter by status (active, closed)' },
    ],
    responseExample: JSON.stringify({
      success: true,
      data: [
        {
          id: 1,
          name: 'Bridge Fund Alpha',
          status: 'active',
          totalCommitted: 5000000,
          totalDeployed: 3500000,
          investors: 12,
        },
      ],
    }, null, 2),
    curlExample: `curl -X GET "https://api.lendautomate.com/v1/funds" \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE"`,
    pythonExample: `response = requests.get(
    "https://api.lendautomate.com/v1/funds",
    headers={"Authorization": f"Bearer {API_KEY}"}
)`,
    jsExample: `const response = await client.get('/funds');`,
  },
  {
    id: 'list-investors',
    method: 'GET',
    path: '/investors',
    title: 'List Investors',
    description: 'Retrieve all investors with portfolio summary.',
    category: 'Investors',
    params: [
      { name: 'page', type: 'number', required: false, description: 'Page number' },
      { name: 'fundId', type: 'number', required: false, description: 'Filter by fund' },
    ],
    responseExample: JSON.stringify({
      success: true,
      data: [
        {
          id: 1,
          name: 'Acme Capital Partners',
          email: 'contact@acmecapital.com',
          committed: 1000000,
          deployed: 750000,
          returns: 45000,
        },
      ],
    }, null, 2),
    curlExample: `curl -X GET "https://api.lendautomate.com/v1/investors" \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE"`,
    pythonExample: `response = requests.get(
    "https://api.lendautomate.com/v1/investors",
    headers={"Authorization": f"Bearer {API_KEY}"}
)`,
    jsExample: `const response = await client.get('/investors');`,
  },
  {
    id: 'get-hmda-report',
    method: 'GET',
    path: '/compliance/hmda',
    title: 'Get HMDA Report',
    description: 'Retrieve HMDA LAR report data for a date range.',
    category: 'Compliance',
    params: [
      { name: 'startDate', type: 'string', required: true, description: 'Start date (YYYY-MM-DD)' },
      { name: 'endDate', type: 'string', required: true, description: 'End date (YYYY-MM-DD)' },
    ],
    responseExample: JSON.stringify({
      success: true,
      data: {
        period: '2026-Q1',
        totalLoans: 45,
        totalAmount: 15000000,
        demographics: {
          byRace: { white: 28, black: 10, asian: 5, other: 2 },
          byGender: { male: 30, female: 15 },
        },
      },
    }, null, 2),
    curlExample: `curl -X GET "https://api.lendautomate.com/v1/compliance/hmda?startDate=2026-01-01&endDate=2026-03-31" \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE"`,
    pythonExample: `response = requests.get(
    "https://api.lendautomate.com/v1/compliance/hmda",
    headers={"Authorization": f"Bearer {API_KEY}"},
    params={"startDate": "2026-01-01", "endDate": "2026-03-31"}
)`,
    jsExample: `const response = await client.get('/compliance/hmda', {
  params: { startDate: '2026-01-01', endDate: '2026-03-31' }
});`,
  },
  {
    id: 'get-dashboard-report',
    method: 'GET',
    path: '/reports/dashboard',
    title: 'Get Dashboard Report',
    description: 'Retrieve key metrics for the dashboard.',
    category: 'Reporting',
    params: [
      { name: 'period', type: 'string', required: false, description: 'Period (today, week, month, year)' },
    ],
    responseExample: JSON.stringify({
      success: true,
      data: {
        totalAUM: 19900000,
        pipelineDeals: 8,
        delinquentLoans: 2,
        fundInvestors: 3,
        pendingCapitalCalls: 1,
      },
    }, null, 2),
    curlExample: `curl -X GET "https://api.lendautomate.com/v1/reports/dashboard" \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE"`,
    pythonExample: `response = requests.get(
    "https://api.lendautomate.com/v1/reports/dashboard",
    headers={"Authorization": f"Bearer {API_KEY}"}
)`,
    jsExample: `const response = await client.get('/reports/dashboard');`,
  },
];

const getMethodColor = (method: string) => {
  switch (method) {
    case 'GET':
      return 'bg-blue-100 text-blue-800';
    case 'POST':
      return 'bg-green-100 text-green-800';
    case 'PUT':
      return 'bg-yellow-100 text-yellow-800';
    case 'PATCH':
      return 'bg-purple-100 text-purple-800';
    case 'DELETE':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

const EndpointCard: React.FC<{ endpoint: Endpoint }> = ({ endpoint }) => {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Card className="mb-4 overflow-hidden border border-gray-200">
      <div
        className="p-4 bg-gray-50 cursor-pointer hover:bg-gray-100 transition-colors"
        onClick={() => setExpanded(!expanded)}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 rounded-full text-sm font-semibold ${getMethodColor(endpoint.method)}`}>
              {endpoint.method}
            </span>
            <div>
              <h3 className="font-semibold text-gray-900">{endpoint.title}</h3>
              <p className="text-sm text-gray-600 font-mono">{endpoint.path}</p>
            </div>
          </div>
          {expanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </div>
        <p className="text-sm text-gray-600 mt-2">{endpoint.description}</p>
      </div>

      {expanded && (
        <div className="p-4 border-t border-gray-200 bg-white">
          {/* Parameters */}
          {endpoint.params && endpoint.params.length > 0 && (
            <div className="mb-6">
              <h4 className="font-semibold text-gray-900 mb-3">Query Parameters</h4>
              <div className="space-y-2">
                {endpoint.params.map((param) => (
                  <div key={param.name} className="bg-gray-50 p-3 rounded">
                    <div className="flex items-center gap-2">
                      <code className="text-sm font-mono text-blue-600">{param.name}</code>
                      <span className="text-xs bg-gray-200 px-2 py-1 rounded">{param.type}</span>
                      {param.required && <span className="text-xs text-red-600 font-semibold">Required</span>}
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{param.description}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Request Body */}
          {endpoint.requestBody && (
            <div className="mb-6">
              <h4 className="font-semibold text-gray-900 mb-3">Request Body</h4>
              <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
                <pre className="text-sm font-mono">{endpoint.requestBody}</pre>
              </div>
            </div>
          )}

          {/* Code Examples */}
          <div className="mb-6">
            <h4 className="font-semibold text-gray-900 mb-3">Code Examples</h4>
            <Tabs defaultValue="curl" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="curl">cURL</TabsTrigger>
                <TabsTrigger value="python">Python</TabsTrigger>
                <TabsTrigger value="js">JavaScript</TabsTrigger>
              </TabsList>
              <TabsContent value="curl">
                <div className="relative bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto mt-2">
                  <pre className="text-sm font-mono">{endpoint.curlExample}</pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2 text-gray-400 hover:text-white"
                    onClick={() => copyToClipboard(endpoint.curlExample)}
                  >
                    {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </TabsContent>
              <TabsContent value="python">
                <div className="relative bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto mt-2">
                  <pre className="text-sm font-mono">{endpoint.pythonExample}</pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2 text-gray-400 hover:text-white"
                    onClick={() => copyToClipboard(endpoint.pythonExample)}
                  >
                    {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </TabsContent>
              <TabsContent value="js">
                <div className="relative bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto mt-2">
                  <pre className="text-sm font-mono">{endpoint.jsExample}</pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2 text-gray-400 hover:text-white"
                    onClick={() => copyToClipboard(endpoint.jsExample)}
                  >
                    {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>

          {/* Response Example */}
          <div>
            <h4 className="font-semibold text-gray-900 mb-3">Response Example</h4>
            <div className="relative bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
              <pre className="text-sm font-mono">{endpoint.responseExample}</pre>
              <Button
                size="sm"
                variant="ghost"
                className="absolute top-2 right-2 text-gray-400 hover:text-white"
                onClick={() => copyToClipboard(endpoint.responseExample)}
              >
                {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};

export default function ApiDocs() {
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [showApiKeyInput, setShowApiKeyInput] = useState(false);

  const categories = Array.from(new Set(endpoints.map((e) => e.category)));
  const filteredEndpoints = selectedCategory
    ? endpoints.filter((e) => e.category === selectedCategory)
    : endpoints;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">API Documentation</h1>
              <p className="text-gray-600 mt-1">Lend Automate - Private Lending Platform</p>
            </div>
            <div className="flex gap-2">
              <Link href="/apidocs/auth">
                <Button variant="outline" className="gap-2">
                  <Code2 className="w-4 h-4" />
                  Auth Guide
                </Button>
              </Link>
              <Button
                onClick={() => setShowApiKeyInput(!showApiKeyInput)}
                variant="outline"
                className="gap-2"
              >
                <Code2 className="w-4 h-4" />
                API Key
              </Button>
            </div>
          </div>

          {showApiKeyInput && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                API Key (stored locally, never sent to server)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="Paste your API key here"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-xs text-gray-600 mt-2">
                Get your API key from Admin Settings → API Keys
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Quick Start */}
        <Card className="mb-8 bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <div className="p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Quick Start</h2>
            <div className="grid md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">1. Get Your API Key</h3>
                <p className="text-sm text-gray-600 mb-3">
                  Login to your account and navigate to Admin Settings → API Keys to generate a new API key.
                </p>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">2. Make Your First Request</h3>
                <div className="bg-gray-900 text-gray-100 p-3 rounded text-xs font-mono overflow-x-auto">
                  curl -H "Authorization: Bearer YOUR_API_KEY" \<br />
                  https://api.lendautomate.com/v1/deals
                </div>
              </div>
            </div>
            <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded flex gap-2">
              <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-yellow-800">
                <strong>New:</strong> Check out the <Link href="/apidocs/auth"><span className="underline">Authentication Guide</span></Link> for detailed OAuth flow and error handling.
              </p>
            </div>
          </div>
        </Card>

        {/* Category Filter */}
        <div className="mb-8">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Filter by Category</h3>
          <div className="flex flex-wrap gap-2">
            <Button
              variant={selectedCategory === null ? 'default' : 'outline'}
              onClick={() => setSelectedCategory(null)}
              className="rounded-full"
            >
              All Endpoints ({endpoints.length})
            </Button>
            {categories.map((category) => {
              const count = endpoints.filter((e) => e.category === category).length;
              return (
                <Button
                  key={category}
                  variant={selectedCategory === category ? 'default' : 'outline'}
                  onClick={() => setSelectedCategory(category)}
                  className="rounded-full"
                >
                  {category} ({count})
                </Button>
              );
            })}
          </div>
        </div>

        {/* Endpoints */}
        <div>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            {selectedCategory ? `${selectedCategory} Endpoints (${filteredEndpoints.length})` : `All Endpoints (${filteredEndpoints.length})`}
          </h3>
          <div className="space-y-4">
            {filteredEndpoints.map((endpoint) => (
              <EndpointCard key={endpoint.id} endpoint={endpoint} />
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="mt-12 pt-8 border-t border-gray-200">
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Documentation</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <Link href="/apidocs/auth">
                    <span className="text-blue-600 hover:underline">Authentication Guide</span>
                  </Link>
                </li>
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    Error Handling
                  </a>
                </li>
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    Rate Limiting
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Resources</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    Postman Collection
                  </a>
                </li>
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    Code Examples
                  </a>
                </li>
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    SDKs & Libraries
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Support</h4>
              <ul className="space-y-2 text-sm">
                <li>
                  <a href="mailto:api-support@lendautomate.com" className="text-blue-600 hover:underline">
                    api-support@lendautomate.com
                  </a>
                </li>
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    Slack Community
                  </a>
                </li>
                <li>
                  <a href="#" className="text-blue-600 hover:underline">
                    GitHub Issues
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="mt-8 pt-8 border-t border-gray-200 text-center text-sm text-gray-600">
            <p>© 2026 Lend Automate. All rights reserved.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
