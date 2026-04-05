import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Copy, Play, RotateCcw, AlertCircle, TrendingUp, Zap } from 'lucide-react';
import { toast } from 'sonner';

interface RequestHistory {
  id: string;
  endpoint: string;
  method: string;
  timestamp: number;
  status?: number;
  duration?: number;
}

interface ApiEndpoint {
  id: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  description: string;
  params?: { name: string; required: boolean; description: string }[];
}

const endpoints: ApiEndpoint[] = [
  {
    id: 'list-deals',
    method: 'GET',
    path: '/deals',
    description: 'List all deals with optional filtering',
    params: [
      { name: 'page', required: false, description: 'Page number (default: 1)' },
      { name: 'limit', required: false, description: 'Items per page (default: 20)' },
      { name: 'status', required: false, description: 'Filter by status' },
    ],
  },
  {
    id: 'create-deal',
    method: 'POST',
    path: '/deals',
    description: 'Create a new deal',
    params: [
      { name: 'borrowerName', required: true, description: 'Borrower name' },
      { name: 'loanAmount', required: true, description: 'Loan amount in dollars' },
      { name: 'propertyAddress', required: true, description: 'Property address' },
    ],
  },
  {
    id: 'record-payment',
    method: 'POST',
    path: '/loans/{loanId}/payments',
    description: 'Record a payment against a loan',
    params: [
      { name: 'loanId', required: true, description: 'Loan ID (path parameter)' },
      { name: 'amount', required: true, description: 'Payment amount' },
      { name: 'date', required: true, description: 'Payment date (YYYY-MM-DD)' },
    ],
  },
  {
    id: 'list-investors',
    method: 'GET',
    path: '/investors',
    description: 'List all investors with portfolio summary',
    params: [
      { name: 'page', required: false, description: 'Page number' },
      { name: 'limit', required: false, description: 'Items per page' },
    ],
  },
  {
    id: 'list-funds',
    method: 'GET',
    path: '/funds',
    description: 'List all investment funds',
    params: [
      { name: 'status', required: false, description: 'Filter by status (active, closed)' },
    ],
  },
];

export default function ApiTestingConsole() {
  const [selectedEndpoint, setSelectedEndpoint] = useState<ApiEndpoint>(endpoints[0]);
  const [requestBody, setRequestBody] = useState('{}');
  const [queryParams, setQueryParams] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [response, setResponse] = useState<{
    status: number;
    data: any;
    duration: number;
  } | null>(null);
  const [history, setHistory] = useState<RequestHistory[]>([]);
  const [apiKey, setApiKey] = useState('');
  const responseRef = useRef<HTMLDivElement>(null);
  const [rateLimit] = useState({
    tier: 'professional',
    requestsRemaining: 750,
    requestsLimit: 1000,
    requestsToday: 250,
    avgResponseTime: 245,
    resetTime: new Date(Date.now() + 3600000),
  });
  const [timeRemaining, setTimeRemaining] = useState('1h 0m');

  // Update countdown timer
  React.useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      const diff = rateLimit.resetTime.getTime() - now.getTime();
      if (diff <= 0) {
        setTimeRemaining('Reset');
      } else {
        const minutes = Math.floor(diff / 60000);
        const seconds = Math.floor((diff % 60000) / 1000);
        setTimeRemaining(`${minutes}m ${seconds}s`);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [rateLimit.resetTime]);

  const usagePercentage = (rateLimit.requestsLimit - rateLimit.requestsRemaining) / rateLimit.requestsLimit * 100;
  const isApproachingLimit = usagePercentage >= 80;

  const getUsageColor = () => {
    if (usagePercentage >= 100) return 'bg-red-500';
    if (isApproachingLimit) return 'bg-yellow-500';
    return 'bg-green-500';
  };}

  const handleExecuteRequest = async () => {
    if (!apiKey) {
      toast.error('Please enter your API key');
      return;
    }

    setIsLoading(true);
    const startTime = Date.now();

    try {
      // Build URL with query parameters
      let url = `https://api.lendautomate.com/v1${selectedEndpoint.path}`;
      const params = new URLSearchParams(queryParams);
      if (Object.keys(queryParams).length > 0) {
        url += `?${params.toString()}`;
      }

      const options: RequestInit = {
        method: selectedEndpoint.method,
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
      };

      if (selectedEndpoint.method !== 'GET' && requestBody) {
        options.body = requestBody;
      }

      const res = await fetch(url, options);
      const data = await res.json();
      const duration = Date.now() - startTime;

      setResponse({
        status: res.status,
        data,
        duration,
      });

      // Add to history
      const newEntry: RequestHistory = {
        id: Date.now().toString(),
        endpoint: selectedEndpoint.path,
        method: selectedEndpoint.method,
        timestamp: Date.now(),
        status: res.status,
        duration,
      };
      setHistory([newEntry, ...history.slice(0, 9)]);

      // Scroll to response
      setTimeout(() => {
        responseRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (error) {
      toast.error(`Request failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      setResponse({
        status: 0,
        data: { error: error instanceof Error ? error.message : 'Unknown error' },
        duration: Date.now() - startTime,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopyAsJson = () => {
    if (response) {
      navigator.clipboard.writeText(JSON.stringify(response.data, null, 2));
      toast.success('Response copied to clipboard');
    }
  };

  const handleCopyAsCurl = () => {
    let curlCommand = `curl -X ${selectedEndpoint.method} "https://api.lendautomate.com/v1${selectedEndpoint.path}"`;
    curlCommand += ` \\\n  -H "Authorization: Bearer YOUR_API_KEY"`;
    curlCommand += ` \\\n  -H "Content-Type: application/json"`;

    if (Object.keys(queryParams).length > 0) {
      const params = new URLSearchParams(queryParams);
      curlCommand = curlCommand.replace('"', `"?${params.toString()}"`);
    }

    if (selectedEndpoint.method !== 'GET' && requestBody) {
      curlCommand += ` \\\n  -d '${requestBody}'`;
    }

    navigator.clipboard.writeText(curlCommand);
    toast.success('cURL command copied to clipboard');
  };

  const getStatusColor = (status: number) => {
    if (status >= 200 && status < 300) return 'text-green-600';
    if (status >= 400 && status < 500) return 'text-yellow-600';
    if (status >= 500) return 'text-red-600';
    return 'text-gray-600';
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold">API Testing Console</h2>
        <p className="text-muted-foreground">Test API endpoints directly from the documentation</p>
      </div>

      {/* API Key Input */}
      <Card className="p-4 bg-blue-50 border-blue-200">
        <div className="space-y-2">
          <label className="text-sm font-medium">API Key</label>
          <Input
            type="password"
            placeholder="Enter your API key (Bearer token)"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            className="font-mono text-xs"
          />
          <p className="text-xs text-muted-foreground">
            Get your API key from Admin Settings → API Keys. Your key is never stored or logged.
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Request Builder */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Request</h3>

          {/* Endpoint Selector */}
          <div className="space-y-2">
            <label className="text-sm font-medium">Endpoint</label>
            <Select value={selectedEndpoint.id} onValueChange={(id) => {
              const endpoint = endpoints.find(e => e.id === id);
              if (endpoint) setSelectedEndpoint(endpoint);
            }}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {endpoints.map((ep) => (
                  <SelectItem key={ep.id} value={ep.id}>
                    <span className={`font-mono text-xs mr-2 ${
                      ep.method === 'GET' ? 'text-blue-600' :
                      ep.method === 'POST' ? 'text-green-600' :
                      ep.method === 'PUT' ? 'text-yellow-600' :
                      'text-red-600'
                    }`}>
                      {ep.method}
                    </span>
                    {ep.path}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{selectedEndpoint.description}</p>
          </div>

          {/* Query Parameters */}
          {selectedEndpoint.params && selectedEndpoint.params.length > 0 && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Parameters</label>
              <div className="space-y-2">
                {selectedEndpoint.params.map((param) => (
                  <div key={param.name}>
                    <label className="text-xs text-muted-foreground">
                      {param.name} {param.required && <span className="text-red-500">*</span>}
                    </label>
                    <Input
                      placeholder={param.description}
                      value={queryParams[param.name] || ''}
                      onChange={(e) => setQueryParams({
                        ...queryParams,
                        [param.name]: e.target.value,
                      })}
                      className="text-sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Request Body */}
          {selectedEndpoint.method !== 'GET' && (
            <div className="space-y-2">
              <label className="text-sm font-medium">Request Body (JSON)</label>
              <textarea
                value={requestBody}
                onChange={(e) => setRequestBody(e.target.value)}
                className="w-full h-40 p-3 border rounded-md font-mono text-xs bg-slate-50"
                placeholder='{"key": "value"}'
              />
            </div>
          )}

          {/* Execute Button */}
          <Button
            onClick={handleExecuteRequest}
            disabled={isLoading}
            className="w-full"
            size="lg"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Sending Request...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" />
                Send Request
              </>
            )}
          </Button>
        </div>

        {/* Response Display */}
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">Response</h3>

          {response ? (
            <div ref={responseRef} className="space-y-3">
              <div className="flex items-center justify-between bg-slate-100 p-3 rounded-md">
                <div className="flex items-center gap-2">
                  <span className={`font-bold text-lg ${getStatusColor(response.status)}`}>
                    {response.status}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    ({response.duration}ms)
                  </span>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyAsJson}
                    className="text-xs"
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Copy JSON
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleCopyAsCurl}
                    className="text-xs"
                  >
                    <Copy className="w-3 h-3 mr-1" />
                    Copy cURL
                  </Button>
                </div>
              </div>

              <div className="bg-slate-50 p-3 rounded-md border overflow-auto max-h-64">
                <pre className="text-xs font-mono whitespace-pre-wrap break-words">
                  {JSON.stringify(response.data, null, 2)}
                </pre>
              </div>
            </div>
          ) : (
            <div className="bg-slate-50 p-8 rounded-md border border-dashed flex items-center justify-center min-h-64">
              <p className="text-muted-foreground text-center">
                Response will appear here after sending a request
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Request History */}
      {history.length > 0 && (
        <Card className="p-4">
          <h3 className="text-lg font-semibold mb-3">Request History</h3>
          <div className="space-y-2 max-h-48 overflow-auto">
            {history.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between p-2 bg-slate-50 rounded-md text-sm"
              >
                <div className="flex items-center gap-3">
                  <span className={`font-mono text-xs px-2 py-1 rounded ${
                    entry.method === 'GET' ? 'bg-blue-100 text-blue-700' :
                    entry.method === 'POST' ? 'bg-green-100 text-green-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {entry.method}
                  </span>
                  <span className="font-mono text-xs">{entry.endpoint}</span>
                </div>
                <div className="flex items-center gap-3">
                  {entry.status && (
                    <span className={`text-xs font-semibold ${getStatusColor(entry.status)}`}>
                      {entry.status}
                    </span>
                  )}
                  <span className="text-xs text-muted-foreground">
                    {entry.duration}ms
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
