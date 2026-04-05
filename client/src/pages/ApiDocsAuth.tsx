import React, { useState } from 'react';
import { Copy, AlertCircle, CheckCircle, Lock, Key, Shield } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link } from 'wouter';

export default function ApiDocsAuth() {
  const [copied, setCopied] = useState(false);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Authentication Guide</h1>
              <p className="text-gray-600 mt-1">Secure API access with API keys and OAuth</p>
            </div>
            <Link href="/apidocs">
              <Button variant="outline">← Back to API Docs</Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Overview */}
        <Card className="mb-8 bg-gradient-to-r from-green-50 to-emerald-50 border-green-200">
          <div className="p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Shield className="w-6 h-6 text-green-600" />
              Authentication Overview
            </h2>
            <p className="text-gray-700 mb-4">
              The Lend Automate API uses <strong>Bearer Token Authentication</strong> for all requests. Every API call must include your API key in the Authorization header.
            </p>
            <div className="bg-white p-4 rounded-lg border border-green-200 font-mono text-sm">
              Authorization: Bearer YOUR_API_KEY_HERE
            </div>
          </div>
        </Card>

        {/* API Key Generation */}
        <Card className="mb-8">
          <div className="p-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <Key className="w-6 h-6 text-blue-600" />
              API Key Generation
            </h3>

            <div className="space-y-6">
              <div>
                <h4 className="font-semibold text-gray-900 mb-3">Step 1: Access Admin Settings</h4>
                <ol className="list-decimal list-inside space-y-2 text-gray-700">
                  <li>Log in to your Lend Automate account</li>
                  <li>Navigate to <code className="bg-gray-100 px-2 py-1 rounded text-sm">Admin Settings</code></li>
                  <li>Click on <code className="bg-gray-100 px-2 py-1 rounded text-sm">API Keys</code> in the left menu</li>
                </ol>
              </div>

              <div>
                <h4 className="font-semibold text-gray-900 mb-3">Step 2: Generate a New Key</h4>
                <ol className="list-decimal list-inside space-y-2 text-gray-700">
                  <li>Click the <code className="bg-gray-100 px-2 py-1 rounded text-sm">Generate New API Key</code> button</li>
                  <li>Enter a descriptive name (e.g., "Production API", "Integration Name")</li>
                  <li>Select the appropriate permissions level</li>
                  <li>Click <code className="bg-gray-100 px-2 py-1 rounded text-sm">Generate</code></li>
                </ol>
              </div>

              <div>
                <h4 className="font-semibold text-gray-900 mb-3">Step 3: Copy and Secure Your Key</h4>
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 flex gap-3">
                  <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-yellow-800">
                    <strong>Important:</strong> Your API key is shown only once. Copy it immediately and store it securely. Never share your API key or commit it to version control.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Making Requests */}
        <Card className="mb-8">
          <div className="p-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Making Authenticated Requests</h3>

            <Tabs defaultValue="curl" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="curl">cURL</TabsTrigger>
                <TabsTrigger value="python">Python</TabsTrigger>
                <TabsTrigger value="js">JavaScript</TabsTrigger>
              </TabsList>

              <TabsContent value="curl" className="mt-4">
                <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
                  <pre className="text-sm font-mono">{`curl -X GET https://api.lendautomate.com/v1/deals \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \\
  -H "Content-Type: application/json"`}</pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2 text-gray-400 hover:text-white"
                    onClick={() => copyToClipboard(`curl -X GET https://api.lendautomate.com/v1/deals \\
  -H "Authorization: Bearer YOUR_API_KEY_HERE" \\
  -H "Content-Type: application/json"`)}
                  >
                    {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="python" className="mt-4">
                <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
                  <pre className="text-sm font-mono">{`import requests

BASE_URL = "https://api.lendautomate.com/v1"
API_KEY = "YOUR_API_KEY_HERE"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

response = requests.get(f"{BASE_URL}/deals", headers=headers)

if response.status_code == 200:
    deals = response.json()["data"]
    print(deals)
else:
    print(f"Error: {response.status_code}")
    print(response.json())`}</pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2 text-gray-400 hover:text-white"
                    onClick={() => copyToClipboard(`import requests

BASE_URL = "https://api.lendautomate.com/v1"
API_KEY = "YOUR_API_KEY_HERE"

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json"
}

response = requests.get(f"{BASE_URL}/deals", headers=headers)

if response.status_code == 200:
    deals = response.json()["data"]
    print(deals)
else:
    print(f"Error: {response.status_code}")
    print(response.json())`)}
                  >
                    {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </TabsContent>

              <TabsContent value="js" className="mt-4">
                <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto">
                  <pre className="text-sm font-mono">{`const axios = require('axios');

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
    const response = await client.get('/deals');
    console.log(response.data.data);
  } catch (error) {
    console.error(\`Error: \${error.response.status}\`);
    console.error(error.response.data);
  }
}

getDeals();`}</pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2 text-gray-400 hover:text-white"
                    onClick={() => copyToClipboard(`const axios = require('axios');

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
    const response = await client.get('/deals');
    console.log(response.data.data);
  } catch (error) {
    console.error(\`Error: \${error.response.status}\`);
    console.error(error.response.data);
  }
}

getDeals();`)}
                  >
                    {copied ? 'Copied!' : <Copy className="w-4 h-4" />}
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </Card>

        {/* Common Authentication Errors */}
        <Card className="mb-8">
          <div className="p-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Common Authentication Errors</h3>

            <div className="space-y-4">
              <div className="border-l-4 border-red-500 bg-red-50 p-4 rounded">
                <h4 className="font-semibold text-red-900 mb-2">401 Unauthorized</h4>
                <p className="text-sm text-red-800 mb-3">
                  <strong>Cause:</strong> Missing, invalid, or expired API key
                </p>
                <div className="bg-white p-3 rounded text-sm font-mono border border-red-200 mb-3">
                  {`{
  "error": "Unauthorized",
  "message": "Invalid API key"
}`}
                </div>
                <p className="text-sm text-red-800">
                  <strong>Solution:</strong> Verify your API key is correct and hasn't expired. Check that the Authorization header is properly formatted: <code className="bg-red-100 px-1">Bearer YOUR_API_KEY</code>
                </p>
              </div>

              <div className="border-l-4 border-orange-500 bg-orange-50 p-4 rounded">
                <h4 className="font-semibold text-orange-900 mb-2">403 Forbidden</h4>
                <p className="text-sm text-orange-800 mb-3">
                  <strong>Cause:</strong> API key doesn't have permission for this endpoint
                </p>
                <div className="bg-white p-3 rounded text-sm font-mono border border-orange-200 mb-3">
                  {`{
  "error": "Forbidden",
  "message": "Insufficient permissions"
}`}
                </div>
                <p className="text-sm text-orange-800">
                  <strong>Solution:</strong> Generate a new API key with the appropriate permissions or contact your administrator to upgrade your key's access level.
                </p>
              </div>

              <div className="border-l-4 border-yellow-500 bg-yellow-50 p-4 rounded">
                <h4 className="font-semibold text-yellow-900 mb-2">429 Too Many Requests</h4>
                <p className="text-sm text-yellow-800 mb-3">
                  <strong>Cause:</strong> Rate limit exceeded (1000 requests/hour per API key)
                </p>
                <div className="bg-white p-3 rounded text-sm font-mono border border-yellow-200 mb-3">
                  {`{
  "error": "Rate limit exceeded",
  "message": "You have exceeded 1000 requests per hour"
}`}
                </div>
                <p className="text-sm text-yellow-800">
                  <strong>Solution:</strong> Implement exponential backoff in your code. Wait before retrying. Check the <code className="bg-yellow-100 px-1">Retry-After</code> header for guidance.
                </p>
              </div>

              <div className="border-l-4 border-blue-500 bg-blue-50 p-4 rounded">
                <h4 className="font-semibold text-blue-900 mb-2">400 Bad Request</h4>
                <p className="text-sm text-blue-800 mb-3">
                  <strong>Cause:</strong> Missing or invalid request parameters
                </p>
                <div className="bg-white p-3 rounded text-sm font-mono border border-blue-200 mb-3">
                  {`{
  "error": "Bad Request",
  "message": "Missing required parameter: startDate"
}`}
                </div>
                <p className="text-sm text-blue-800">
                  <strong>Solution:</strong> Check the API documentation for required parameters. Ensure all required fields are included in your request.
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* Best Practices */}
        <Card className="mb-8">
          <div className="p-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-2">
              <CheckCircle className="w-6 h-6 text-green-600" />
              Security Best Practices
            </h3>

            <div className="space-y-4">
              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-700 font-semibold">✓</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Store API keys securely</h4>
                  <p className="text-sm text-gray-600">Use environment variables or secure vaults. Never hardcode API keys in your source code.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-700 font-semibold">✓</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Rotate keys regularly</h4>
                  <p className="text-sm text-gray-600">Generate new API keys periodically and revoke old ones. This limits the impact of a compromised key.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-700 font-semibold">✓</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Use HTTPS only</h4>
                  <p className="text-sm text-gray-600">All API requests must use HTTPS. Never send API keys over unencrypted connections.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-700 font-semibold">✓</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Implement rate limiting</h4>
                  <p className="text-sm text-gray-600">Respect the 1000 requests/hour limit. Implement exponential backoff for retries.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                  <span className="text-green-700 font-semibold">✓</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Monitor API usage</h4>
                  <p className="text-sm text-gray-600">Regularly check your API key usage in Admin Settings to detect unusual activity.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                  <span className="text-red-700 font-semibold">✗</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Don't commit API keys to version control</h4>
                  <p className="text-sm text-gray-600">Use .gitignore to exclude .env files. If you accidentally commit a key, revoke it immediately.</p>
                </div>
              </div>

              <div className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                  <span className="text-red-700 font-semibold">✗</span>
                </div>
                <div>
                  <h4 className="font-semibold text-gray-900">Don't share API keys in emails or chat</h4>
                  <p className="text-sm text-gray-600">If you need to share access, generate a new key for that user instead.</p>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Support */}
        <Card className="bg-gradient-to-r from-purple-50 to-pink-50 border-purple-200">
          <div className="p-6">
            <h3 className="text-2xl font-bold text-gray-900 mb-4">Need Help?</h3>
            <p className="text-gray-700 mb-4">
              If you're having trouble with authentication or need assistance with the API, we're here to help.
            </p>
            <div className="space-y-2 text-sm">
              <p>
                <strong>Email:</strong>{' '}
                <a href="mailto:api-support@lendautomate.com" className="text-blue-600 hover:underline">
                  api-support@lendautomate.com
                </a>
              </p>
              <p>
                <strong>Documentation:</strong>{' '}
                <Link href="/apidocs">
                  <span className="text-blue-600 hover:underline cursor-pointer">Back to API Documentation</span>
                </Link>
              </p>
              <p>
                <strong>Status:</strong>{' '}
                <a href="#" className="text-blue-600 hover:underline">
                  API Status Page
                </a>
              </p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
