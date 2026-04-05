import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Copy, ChevronDown, ChevronUp } from 'lucide-react';
import { toast } from 'sonner';

interface WebhookEvent {
  name: string;
  description: string;
  payload: string;
}

const webhookEvents: WebhookEvent[] = [
  {
    name: 'deal.created',
    description: 'Triggered when a new deal is created in the system',
    payload: `{
  "event": "deal.created",
  "timestamp": "2026-04-05T10:30:00Z",
  "data": {
    "id": "deal_123",
    "borrowerName": "John Doe",
    "loanAmount": 500000,
    "propertyAddress": "123 Main St, San Francisco, CA",
    "status": "pending",
    "createdAt": "2026-04-05T10:30:00Z"
  }
}`,
  },
  {
    name: 'payment.recorded',
    description: 'Triggered when a payment is recorded against a loan',
    payload: `{
  "event": "payment.recorded",
  "timestamp": "2026-04-05T11:15:00Z",
  "data": {
    "id": "payment_456",
    "loanId": "loan_123",
    "amount": 5000.00,
    "date": "2026-04-05",
    "paymentType": "principal_and_interest",
    "newBalance": 495000.00,
    "recordedAt": "2026-04-05T11:15:00Z"
  }
}`,
  },
  {
    name: 'investor.responded',
    description: 'Triggered when an investor responds to a capital call',
    payload: `{
  "event": "investor.responded",
  "timestamp": "2026-04-05T12:45:00Z",
  "data": {
    "id": "response_789",
    "capitalCallId": "call_123",
    "investorId": "inv_456",
    "investorName": "Acme Capital",
    "response": "accepted",
    "commitmentAmount": 250000,
    "respondedAt": "2026-04-05T12:45:00Z"
  }
}`,
  },
  {
    name: 'loan.modified',
    description: 'Triggered when loan terms are modified',
    payload: `{
  "event": "loan.modified",
  "timestamp": "2026-04-05T14:20:00Z",
  "data": {
    "id": "loan_123",
    "dealId": "deal_123",
    "changes": {
      "interestRate": {
        "from": 6.5,
        "to": 6.75
      },
      "maturityDate": {
        "from": "2029-04-05",
        "to": "2029-06-05"
      }
    },
    "modifiedAt": "2026-04-05T14:20:00Z",
    "modifiedBy": "user_789"
  }
}`,
  },
];

export default function WebhookDocs() {
  const [expandedEvent, setExpandedEvent] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const copyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopied(id);
    toast.success('Payload copied to clipboard');
    setTimeout(() => setCopied(null), 2000);
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Webhook Documentation</h1>
        <p className="text-muted-foreground">
          Receive real-time notifications about events in your Lend Automate account
        </p>
      </div>

      {/* Overview */}
      <Card className="p-6 bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
        <h2 className="text-xl font-semibold mb-4">Webhook Overview</h2>
        <div className="space-y-3 text-sm">
          <p>
            Webhooks allow you to receive HTTP POST requests to your endpoint whenever specific events occur in Lend Automate. This enables real-time integration with your systems.
          </p>
          <div className="bg-white p-3 rounded border border-blue-200">
            <p className="font-semibold text-xs mb-2">Key Features:</p>
            <ul className="space-y-1 text-xs">
              <li>✓ Real-time event delivery</li>
              <li>✓ Automatic retry with exponential backoff</li>
              <li>✓ HMAC-SHA256 signature verification</li>
              <li>✓ Event filtering and routing</li>
              <li>✓ Delivery logs and debugging tools</li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Webhook Events */}
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold">Webhook Events</h2>
        <div className="space-y-2">
          {webhookEvents.map((event) => (
            <Card key={event.name} className="p-4">
              <button
                onClick={() => setExpandedEvent(expandedEvent === event.name ? null : event.name)}
                className="w-full flex items-center justify-between hover:bg-slate-50 p-2 rounded transition"
              >
                <div className="text-left">
                  <h3 className="font-semibold text-sm">{event.name}</h3>
                  <p className="text-xs text-muted-foreground">{event.description}</p>
                </div>
                {expandedEvent === event.name ? (
                  <ChevronUp className="w-4 h-4 text-muted-foreground" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                )}
              </button>

              {expandedEvent === event.name && (
                <div className="mt-4 pt-4 border-t space-y-3">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-sm font-semibold">Payload Example</h4>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => copyCode(event.payload, event.name)}
                        className="text-xs"
                      >
                        <Copy className="w-3 h-3 mr-1" />
                        {copied === event.name ? 'Copied!' : 'Copy'}
                      </Button>
                    </div>
                    <div className="bg-slate-900 text-slate-100 p-3 rounded overflow-auto max-h-64">
                      <pre className="text-xs font-mono whitespace-pre-wrap">{event.payload}</pre>
                    </div>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>

      {/* Signature Verification */}
      <Card className="p-6 bg-amber-50 border-amber-200">
        <h2 className="text-xl font-semibold mb-4">Signature Verification</h2>
        <p className="text-sm mb-4">
          Every webhook request includes an <code className="bg-white px-2 py-1 rounded text-xs font-mono">X-Webhook-Signature</code> header containing an HMAC-SHA256 signature. Verify this signature to ensure the request came from Lend Automate.
        </p>

        <Tabs defaultValue="python" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="python">Python</TabsTrigger>
            <TabsTrigger value="nodejs">Node.js</TabsTrigger>
            <TabsTrigger value="php">PHP</TabsTrigger>
          </TabsList>

          <TabsContent value="python" className="mt-4">
            <div className="bg-slate-900 text-slate-100 p-4 rounded overflow-auto">
              <pre className="text-xs font-mono">{`import hmac
import hashlib
import json

def verify_webhook(request_body, signature, secret):
    """Verify webhook signature"""
    computed_signature = hmac.new(
        secret.encode(),
        request_body.encode(),
        hashlib.sha256
    ).hexdigest()
    
    return hmac.compare_digest(signature, computed_signature)

# In your Flask/Django view:
@app.route('/webhooks/lendautomate', methods=['POST'])
def handle_webhook():
    signature = request.headers.get('X-Webhook-Signature')
    body = request.get_data(as_text=True)
    
    if not verify_webhook(body, signature, 'your_webhook_secret'):
        return {'error': 'Invalid signature'}, 401
    
    data = json.loads(body)
    # Process webhook event
    return {'status': 'received'}, 200`}</pre>
            </div>
          </TabsContent>

          <TabsContent value="nodejs" className="mt-4">
            <div className="bg-slate-900 text-slate-100 p-4 rounded overflow-auto">
              <pre className="text-xs font-mono">{`const crypto = require('crypto');

function verifyWebhook(requestBody, signature, secret) {
  const computedSignature = crypto
    .createHmac('sha256', secret)
    .update(requestBody)
    .digest('hex');
  
  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(computedSignature)
  );
}

// In your Express route:
app.post('/webhooks/lendautomate', (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const body = req.rawBody; // Make sure to capture raw body
  
  try {
    if (!verifyWebhook(body, signature, 'your_webhook_secret')) {
      return res.status(401).json({ error: 'Invalid signature' });
    }
    
    const data = JSON.parse(body);
    // Process webhook event
    res.json({ status: 'received' });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});`}</pre>
            </div>
          </TabsContent>

          <TabsContent value="php" className="mt-4">
            <div className="bg-slate-900 text-slate-100 p-4 rounded overflow-auto">
              <pre className="text-xs font-mono">{`<?php

function verifyWebhook($requestBody, $signature, $secret) {
    $computedSignature = hash_hmac(
        'sha256',
        $requestBody,
        $secret,
        false
    );
    
    return hash_equals($signature, $computedSignature);
}

// In your webhook endpoint:
$signature = $_SERVER['HTTP_X_WEBHOOK_SIGNATURE'] ?? '';
$body = file_get_contents('php://input');

if (!verifyWebhook($body, $signature, 'your_webhook_secret')) {
    http_response_code(401);
    echo json_encode(['error' => 'Invalid signature']);
    exit;
}

$data = json_decode($body, true);
// Process webhook event

http_response_code(200);
echo json_encode(['status' => 'received']);
?>`}</pre>
            </div>
          </TabsContent>
        </Tabs>
      </Card>

      {/* Retry Logic */}
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">Retry Logic</h2>
        <p className="text-sm mb-4">
          If your endpoint returns a non-2xx status code or times out, Lend Automate will automatically retry the webhook with exponential backoff.
        </p>
        <div className="bg-slate-50 p-4 rounded border space-y-2">
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <p className="font-semibold">Attempt</p>
              <p className="text-muted-foreground">1st</p>
              <p className="text-muted-foreground">2nd</p>
              <p className="text-muted-foreground">3rd</p>
              <p className="text-muted-foreground">4th</p>
              <p className="text-muted-foreground">5th</p>
            </div>
            <div>
              <p className="font-semibold">Delay</p>
              <p className="text-muted-foreground">Immediate</p>
              <p className="text-muted-foreground">5 seconds</p>
              <p className="text-muted-foreground">30 seconds</p>
              <p className="text-muted-foreground">2 minutes</p>
              <p className="text-muted-foreground">5 minutes</p>
            </div>
          </div>
          <p className="text-xs text-muted-foreground pt-2">
            After 5 failed attempts, the webhook is marked as failed and you'll receive a notification.
          </p>
        </div>
      </Card>

      {/* Best Practices */}
      <Card className="p-6 bg-green-50 border-green-200">
        <h2 className="text-xl font-semibold mb-4">Best Practices</h2>
        <ul className="space-y-2 text-sm">
          <li className="flex gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Verify signatures:</strong> Always verify the webhook signature before processing the event</span>
          </li>
          <li className="flex gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Handle retries:</strong> Implement idempotency to handle duplicate webhook deliveries</span>
          </li>
          <li className="flex gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Respond quickly:</strong> Return a 2xx status within 30 seconds. Process events asynchronously</span>
          </li>
          <li className="flex gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Log events:</strong> Keep detailed logs of webhook deliveries for debugging</span>
          </li>
          <li className="flex gap-2">
            <span className="text-green-600 font-bold">✓</span>
            <span><strong>Use HTTPS:</strong> Always use HTTPS endpoints for webhook URLs</span>
          </li>
        </ul>
      </Card>

      {/* Testing */}
      <Card className="p-6">
        <h2 className="text-xl font-semibold mb-4">Testing Webhooks</h2>
        <p className="text-sm mb-4">
          Use these tools to test your webhook implementation:
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Button
            variant="outline"
            onClick={() => window.open('https://webhook.site', '_blank')}
            className="justify-start"
          >
            Webhook.site - Inspect webhooks
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open('https://requestbin.com', '_blank')}
            className="justify-start"
          >
            RequestBin - Debug HTTP requests
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open('https://ngrok.com', '_blank')}
            className="justify-start"
          >
            ngrok - Local tunnel
          </Button>
          <Button
            variant="outline"
            onClick={() => window.open('https://localtunnel.me', '_blank')}
            className="justify-start"
          >
            LocalTunnel - Expose localhost
          </Button>
        </div>
      </Card>

      {/* Support */}
      <Card className="p-6 bg-slate-50">
        <h2 className="text-xl font-semibold mb-4">Need Help?</h2>
        <div className="space-y-2 text-sm">
          <p>
            Check the <a href="/apidocs" className="text-blue-600 hover:underline">API Documentation</a> for more details
          </p>
          <p>
            Contact support: <a href="mailto:api-support@lendautomate.com" className="text-blue-600 hover:underline">api-support@lendautomate.com</a>
          </p>
        </div>
      </Card>
    </div>
  );
}
