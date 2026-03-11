'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, Code, ExternalLink } from 'lucide-react';

export default function APIDocumentationUI() {
  const [activeTab, setActiveTab] = useState('overview');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const copyToClipboard = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Compliance API Documentation</h1>
        <p className="text-gray-600 mt-2">Embed compliance checks into external systems with our comprehensive REST API</p>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">6</p>
              <p className="text-sm text-gray-600">Core Endpoints</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">5</p>
              <p className="text-sm text-gray-600">SDK Languages</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">1000</p>
              <p className="text-sm text-gray-600">Req/Hour</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-2xl font-bold">v1.0.0</p>
              <p className="text-sm text-gray-600">Latest Version</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="endpoints">Endpoints</TabsTrigger>
          <TabsTrigger value="examples">Examples</TabsTrigger>
          <TabsTrigger value="sdks">SDKs</TabsTrigger>
          <TabsTrigger value="reference">Reference</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Getting Started</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="font-medium mb-2">Base URL</p>
                  <code className="bg-gray-100 p-2 rounded block text-sm">https://api.mortgageautomator.com/v1</code>
                </div>
                <div>
                  <p className="font-medium mb-2">Authentication</p>
                  <p className="text-sm text-gray-600">Use Bearer token in Authorization header:</p>
                  <code className="bg-gray-100 p-2 rounded block text-sm mt-1">Authorization: Bearer YOUR_API_KEY</code>
                </div>
                <div>
                  <p className="font-medium mb-2">Rate Limits</p>
                  <p className="text-sm text-gray-600">Standard: 1,000 requests/hour • Premium: 10,000 requests/hour</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Key Features</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  'Real-time compliance checking',
                  'Automated violation detection',
                  'Risk forecasting with ML models',
                  'Audit trail tracking',
                  'Webhook support for events',
                  'Officer certification verification',
                ].map((feature) => (
                  <div key={feature} className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                    <p className="text-sm">{feature}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Endpoints Tab */}
        <TabsContent value="endpoints">
          <div className="space-y-3">
            {[
              {
                method: 'POST',
                path: '/compliance/check',
                name: 'Check Loan Compliance',
                description: 'Perform real-time compliance check',
              },
              {
                method: 'GET',
                path: '/compliance/violations/:loanId',
                name: 'Get Violations',
                description: 'Retrieve compliance violations',
              },
              {
                method: 'POST',
                path: '/compliance/remediate',
                name: 'Remediate Violation',
                description: 'Auto-remediate a violation',
              },
              {
                method: 'POST',
                path: '/compliance/forecast-risk',
                name: 'Forecast Risk',
                description: 'Predict compliance violations',
              },
              {
                method: 'GET',
                path: '/compliance/verify-officer/:code',
                name: 'Verify Officer',
                description: 'Verify loan officer certification',
              },
              {
                method: 'GET',
                path: '/compliance/audit-trail/:loanId',
                name: 'Get Audit Trail',
                description: 'Retrieve compliance audit trail',
              },
            ].map((endpoint) => (
              <Card key={endpoint.path}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge className={endpoint.method === 'POST' ? 'bg-blue-100 text-blue-800' : 'bg-green-100 text-green-800'}>
                          {endpoint.method}
                        </Badge>
                        <code className="text-sm font-mono">{endpoint.path}</code>
                      </div>
                      <p className="font-medium text-sm">{endpoint.name}</p>
                      <p className="text-xs text-gray-600">{endpoint.description}</p>
                    </div>
                    <Button size="sm" variant="outline">
                      View Details
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Examples Tab */}
        <TabsContent value="examples">
          <Card>
            <CardHeader>
              <CardTitle>Code Examples</CardTitle>
              <CardDescription>Integration examples in multiple languages</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                {
                  id: 'js-example',
                  language: 'JavaScript',
                  code: `const axios = require('axios');

const checkCompliance = async (loanId) => {
  const response = await axios.post(
    'https://api.mortgageautomator.com/v1/compliance/check',
    { loanId, checkType: 'fair-lending' },
    { headers: { 'Authorization': 'Bearer YOUR_API_KEY' } }
  );
  console.log('Score:', response.data.complianceScore);
};`,
                },
                {
                  id: 'python-example',
                  language: 'Python',
                  code: `import requests

def check_compliance(loan_id):
    response = requests.post(
        'https://api.mortgageautomator.com/v1/compliance/check',
        json={'loanId': loan_id, 'checkType': 'fair-lending'},
        headers={'Authorization': 'Bearer YOUR_API_KEY'}
    )
    print(f"Score: {response.json()['complianceScore']}")`,
                },
                {
                  id: 'curl-example',
                  language: 'cURL',
                  code: `curl -X POST https://api.mortgageautomator.com/v1/compliance/check \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"loanId": "LOAN-001", "checkType": "fair-lending"}'`,
                },
              ].map((example) => (
                <div key={example.id} className="p-4 border rounded-lg">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-medium text-sm">{example.language}</p>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => copyToClipboard(example.code, example.id)}
                      className="gap-1"
                    >
                      <Copy className="h-3 w-3" />
                      {copiedCode === example.id ? 'Copied!' : 'Copy'}
                    </Button>
                  </div>
                  <pre className="bg-gray-900 text-gray-100 p-3 rounded text-xs overflow-x-auto">
                    <code>{example.code}</code>
                  </pre>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* SDKs Tab */}
        <TabsContent value="sdks">
          <div className="space-y-3">
            {[
              {
                name: 'JavaScript/Node.js SDK',
                package: '@mortgageautomator/compliance-sdk',
                install: 'npm install @mortgageautomator/compliance-sdk',
              },
              {
                name: 'Python SDK',
                package: 'mortgageautomator-compliance',
                install: 'pip install mortgageautomator-compliance',
              },
              {
                name: 'Java SDK',
                package: 'com.mortgageautomator:compliance-sdk',
                install: 'Maven: Add to pom.xml',
              },
              {
                name: 'C# SDK',
                package: 'MortgageAutomator.ComplianceSDK',
                install: 'NuGet: Install-Package MortgageAutomator.ComplianceSDK',
              },
            ].map((sdk) => (
              <Card key={sdk.package}>
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{sdk.name}</p>
                      <code className="text-xs text-gray-600 block mt-1">{sdk.package}</code>
                      <code className="text-xs bg-gray-100 p-2 rounded block mt-2">{sdk.install}</code>
                    </div>
                    <Button size="sm" variant="outline" className="gap-1">
                      <ExternalLink className="h-3 w-3" />
                      Docs
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Reference Tab */}
        <TabsContent value="reference">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>HTTP Status Codes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { code: 200, message: 'OK - Request successful' },
                  { code: 400, message: 'Bad Request - Invalid parameters' },
                  { code: 401, message: 'Unauthorized - Invalid API key' },
                  { code: 429, message: 'Rate Limited - Too many requests' },
                  { code: 500, message: 'Server Error - Internal error' },
                ].map((item) => (
                  <div key={item.code} className="flex items-center justify-between p-2 border rounded">
                    <p className="text-sm font-mono font-bold">{item.code}</p>
                    <p className="text-sm text-gray-600">{item.message}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Rate Limit Headers</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { header: 'X-RateLimit-Limit', description: 'Total requests allowed' },
                  { header: 'X-RateLimit-Remaining', description: 'Requests remaining' },
                  { header: 'X-RateLimit-Reset', description: 'Unix timestamp of reset' },
                ].map((item) => (
                  <div key={item.header} className="p-2 border rounded">
                    <p className="text-sm font-mono font-bold">{item.header}</p>
                    <p className="text-xs text-gray-600">{item.description}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <div className="flex gap-2">
        <Button className="flex-1 gap-2">
          <Code className="h-4 w-4" />
          Generate API Key
        </Button>
        <Button variant="outline" className="flex-1">
          View Full Documentation
        </Button>
      </div>
    </div>
  );
}
