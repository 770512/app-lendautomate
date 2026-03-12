import { router, adminProcedure, publicProcedure } from '../_core/trpc';
import { z } from 'zod';

export const apiDocumentationRouter = router({
  // Get API documentation overview
  getAPIDocumentation: publicProcedure.query(async () => {
    return {
      apiVersion: '1.0.0',
      baseUrl: 'https://api.mortgageautomator.com/v1',
      documentation: {
        title: 'Mortgage Automator Compliance API',
        description: 'Comprehensive API for embedding compliance checks into external systems',
        version: '1.0.0',
        contact: {
          name: 'API Support',
          email: 'api-support@mortgageautomator.com',
          url: 'https://mortgageautomator.com/support',
        },
        license: {
          name: 'Commercial License',
          url: 'https://mortgageautomator.com/license',
        },
      },
    };
  }),

  // Get API endpoints documentation
  getAPIEndpoints: publicProcedure.query(async () => {
    return {
      endpoints: [
        {
          id: 'endpoint-check-compliance',
          method: 'POST',
          path: '/compliance/check',
          name: 'Check Loan Compliance',
          description: 'Perform real-time compliance check on a loan',
          authentication: 'Bearer Token',
          parameters: [
            { name: 'loanId', type: 'string', required: true, description: 'Unique loan identifier' },
            { name: 'checkType', type: 'string', required: false, description: 'Specific check (fair-lending, disclosure, pricing)' },
          ],
          response: {
            status: 'success',
            complianceScore: 98.5,
            violations: [],
            recommendations: [],
          },
          rateLimit: '1000 requests/hour',
          example: {
            request: `POST /compliance/check
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json

{
  "loanId": "LOAN-001",
  "checkType": "fair-lending"
}`,
            response: `{
  "status": "success",
  "loanId": "LOAN-001",
  "complianceScore": 98.5,
  "violations": [],
  "recommendations": [],
  "timestamp": "2026-03-03T13:00:00Z"
}`,
          },
        },
        {
          id: 'endpoint-get-violations',
          method: 'GET',
          path: '/compliance/violations/:loanId',
          name: 'Get Loan Violations',
          description: 'Retrieve all compliance violations for a loan',
          authentication: 'Bearer Token',
          parameters: [
            { name: 'loanId', type: 'string', required: true, description: 'Unique loan identifier' },
            { name: 'limit', type: 'integer', required: false, description: 'Max results (default: 50)' },
          ],
          response: {
            violations: [
              {
                id: 'viol-001',
                type: 'Disclosure Error',
                severity: 'high',
                description: 'Missing TRID disclosure',
              },
            ],
            total: 1,
          },
          rateLimit: '1000 requests/hour',
          example: {
            request: `GET /compliance/violations/LOAN-001
Authorization: Bearer YOUR_API_KEY`,
            response: `{
  "violations": [
    {
      "id": "viol-001",
      "type": "Disclosure Error",
      "severity": "high",
      "description": "Missing TRID disclosure",
      "detectedAt": "2026-03-01T10:00:00Z"
    }
  ],
  "total": 1
}`,
          },
        },
        {
          id: 'endpoint-remediate',
          method: 'POST',
          path: '/compliance/remediate',
          name: 'Remediate Violation',
          description: 'Auto-remediate a compliance violation',
          authentication: 'Bearer Token',
          parameters: [
            { name: 'violationId', type: 'string', required: true, description: 'Violation identifier' },
            { name: 'remediationType', type: 'string', required: true, description: 'Remediation action' },
          ],
          response: {
            status: 'remediated',
            violationId: 'viol-001',
            remediatedAt: '2026-03-03T13:00:00Z',
          },
          rateLimit: '500 requests/hour',
          example: {
            request: `POST /compliance/remediate
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json

{
  "violationId": "viol-001",
  "remediationType": "auto-send-disclosure"
}`,
            response: `{
  "status": "remediated",
  "violationId": "viol-001",
  "remediatedAt": "2026-03-03T13:00:00Z",
  "auditLog": "Disclosure automatically sent to borrower"
}`,
          },
        },
        {
          id: 'endpoint-forecast-risk',
          method: 'POST',
          path: '/compliance/forecast-risk',
          name: 'Forecast Compliance Risk',
          description: 'Predict compliance violations for a loan',
          authentication: 'Bearer Token',
          parameters: [
            { name: 'loanData', type: 'object', required: true, description: 'Loan details for analysis' },
          ],
          response: {
            riskScore: 45,
            riskLevel: 'medium',
            predictedViolations: ['Documentation Incomplete'],
            confidence: 0.72,
          },
          rateLimit: '500 requests/hour',
          example: {
            request: `POST /compliance/forecast-risk
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json

{
  "loanData": {
    "loanAmount": 350000,
    "loanType": "Conventional",
    "borrowerProfile": "Standard",
    "processingTime": 15
  }
}`,
            response: `{
  "riskScore": 45,
  "riskLevel": "medium",
  "predictedViolations": ["Documentation Incomplete"],
  "confidence": 0.72,
  "recommendations": ["Verify all documents", "Review timeline"]
}`,
          },
        },
        {
          id: 'endpoint-verify-officer',
          method: 'GET',
          path: '/compliance/verify-officer/:certificationCode',
          name: 'Verify Loan Officer Certification',
          description: 'Verify loan officer certification status',
          authentication: 'None (Public)',
          parameters: [
            { name: 'certificationCode', type: 'string', required: true, description: 'Officer certification code' },
          ],
          response: {
            verified: true,
            officerName: 'Sarah Johnson',
            certificationLevel: 'Gold',
            expiryDate: '2027-03-03',
          },
          rateLimit: '5000 requests/hour',
          example: {
            request: `GET /compliance/verify-officer/CERT-2024-GOLD-12345`,
            response: `{
  "verified": true,
  "officerName": "Sarah Johnson",
  "certificationLevel": "Gold",
  "issueDate": "2024-03-03",
  "expiryDate": "2027-03-03",
  "complianceRating": 94.5
}`,
          },
        },
        {
          id: 'endpoint-audit-trail',
          method: 'GET',
          path: '/compliance/audit-trail/:loanId',
          name: 'Get Audit Trail',
          description: 'Retrieve complete compliance audit trail for a loan',
          authentication: 'Bearer Token',
          parameters: [
            { name: 'loanId', type: 'string', required: true, description: 'Unique loan identifier' },
          ],
          response: {
            auditTrail: [
              {
                timestamp: '2026-03-01T10:00:00Z',
                event: 'Compliance Check',
                status: 'passed',
              },
            ],
            total: 15,
          },
          rateLimit: '1000 requests/hour',
          example: {
            request: `GET /compliance/audit-trail/LOAN-001
Authorization: Bearer YOUR_API_KEY`,
            response: `{
  "auditTrail": [
    {
      "timestamp": "2026-03-01T10:00:00Z",
      "event": "Compliance Check",
      "status": "passed",
      "details": "All checks passed"
    }
  ],
  "total": 15
}`,
          },
        },
      ],
    };
  }),

  // Get authentication guide
  getAuthenticationGuide: publicProcedure.query(async () => {
    return {
      guide: {
        title: 'Authentication Guide',
        description: 'How to authenticate API requests',
        methods: [
          {
            name: 'Bearer Token',
            description: 'Include API key in Authorization header',
            example: 'Authorization: Bearer YOUR_API_KEY',
            howToGetKey: 'Generate from API Settings in admin dashboard',
          },
          {
            name: 'API Key Query Parameter',
            description: 'Include API key as query parameter',
            example: '?api_key=YOUR_API_KEY',
            howToGetKey: 'Generate from API Settings in admin dashboard',
          },
        ],
        bestPractices: [
          'Never commit API keys to version control',
          'Rotate keys regularly',
          'Use different keys for different environments',
          'Monitor key usage in dashboard',
          'Revoke compromised keys immediately',
        ],
      },
    };
  }),

  // Get code examples
  getCodeExamples: publicProcedure
    .input(z.object({ language: z.enum(['javascript', 'python', 'curl', 'java', 'csharp']) }))
    .query(async ({ input }) => {
      const examples: Record<string, string> = {
        javascript: `
const axios = require('axios');

const checkCompliance = async (loanId) => {
  try {
    const response = await axios.post(
      'https://api.mortgageautomator.com/v1/compliance/check',
      { loanId, checkType: 'fair-lending' },
      {
        headers: {
          'Authorization': 'Bearer YOUR_API_KEY',
          'Content-Type': 'application/json'
        }
      }
    );
    console.log('Compliance Score:', response.data.complianceScore);
    return response.data;
  } catch (error) {
    console.error('API Error:', error.response.data);
  }
};

checkCompliance('LOAN-001');
`,
        python: `
import requests

def check_compliance(loan_id):
    url = 'https://api.mortgageautomator.com/v1/compliance/check'
    headers = {
        'Authorization': 'Bearer YOUR_API_KEY',
        'Content-Type': 'application/json'
    }
    payload = {
        'loanId': loan_id,
        'checkType': 'fair-lending'
    }
    
    response = requests.post(url, json=payload, headers=headers)
    if response.status_code == 200:
        data = response.json()
        print(f"Compliance Score: {data['complianceScore']}")
        return data
    else:
        print(f"Error: {response.status_code}")
        print(response.json())

check_compliance('LOAN-001')
`,
        curl: `
curl -X POST https://api.mortgageautomator.com/v1/compliance/check \\
  -H "Authorization: Bearer YOUR_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "loanId": "LOAN-001",
    "checkType": "fair-lending"
  }'
`,
        java: `
import okhttp3.*;
import org.json.JSONObject;

public class ComplianceAPI {
    public static void checkCompliance(String loanId) throws Exception {
        OkHttpClient client = new OkHttpClient();
        
        JSONObject json = new JSONObject();
        json.put("loanId", loanId);
        json.put("checkType", "fair-lending");
        
        RequestBody body = RequestBody.create(
            json.toString(),
            MediaType.get("application/json; charset=utf-8")
        );
        
        Request request = new Request.Builder()
            .url("https://api.mortgageautomator.com/v1/compliance/check")
            .addHeader("Authorization", "Bearer YOUR_API_KEY")
            .post(body)
            .build();
        
        Response response = client.newCall(request).execute();
        System.out.println(response.body().string());
    }
}
`,
        csharp: `
using System;
using System.Net.Http;
using System.Text;
using Newtonsoft.Json;

class ComplianceAPI {
    static async Task CheckCompliance(string loanId) {
        using (HttpClient client = new HttpClient()) {
            client.DefaultRequestHeaders.Add(
                "Authorization", 
                "Bearer YOUR_API_KEY"
            );
            
            var payload = new {
                loanId = loanId,
                checkType = "fair-lending"
            };
            
            var content = new StringContent(
                JsonConvert.SerializeObject(payload),
                Encoding.UTF8,
                "application/json"
            );
            
            var response = await client.PostAsync(
                "https://api.mortgageautomator.com/v1/compliance/check",
                content
            );
            
            string result = await response.Content.ReadAsStringAsync();
            Console.WriteLine(result);
        }
    }
}
`,
      };

      return {
        language: input.language,
        code: examples[input.language] || examples.javascript,
        description: `Complete example for ${input.language}`,
      };
    }),

  // Get error codes and responses
  getErrorCodes: publicProcedure.query(async () => {
    return {
      errors: [
        {
          code: 400,
          message: 'Bad Request',
          description: 'Invalid request parameters',
          example: 'Missing required loanId parameter',
        },
        {
          code: 401,
          message: 'Unauthorized',
          description: 'Invalid or missing API key',
          example: 'Authorization header missing',
        },
        {
          code: 403,
          message: 'Forbidden',
          description: 'API key does not have permission',
          example: 'Key does not have access to this endpoint',
        },
        {
          code: 404,
          message: 'Not Found',
          description: 'Resource not found',
          example: 'Loan with ID LOAN-999 not found',
        },
        {
          code: 429,
          message: 'Rate Limited',
          description: 'Too many requests',
          example: 'Rate limit exceeded: 1000 requests/hour',
        },
        {
          code: 500,
          message: 'Internal Server Error',
          description: 'Server error',
          example: 'An unexpected error occurred',
        },
      ],
    };
  }),

  // Get webhook documentation
  getWebhookDocumentation: publicProcedure.query(async () => {
    return {
      webhooks: [
        {
          id: 'webhook-violation-detected',
          event: 'compliance.violation.detected',
          description: 'Triggered when a compliance violation is detected',
          payload: {
            event: 'compliance.violation.detected',
            timestamp: '2026-03-03T13:00:00Z',
            loanId: 'LOAN-001',
            violation: {
              id: 'viol-001',
              type: 'Disclosure Error',
              severity: 'high',
            },
          },
        },
        {
          id: 'webhook-check-completed',
          event: 'compliance.check.completed',
          description: 'Triggered when compliance check is completed',
          payload: {
            event: 'compliance.check.completed',
            timestamp: '2026-03-03T13:00:00Z',
            loanId: 'LOAN-001',
            result: {
              status: 'passed',
              complianceScore: 98.5,
            },
          },
        },
        {
          id: 'webhook-remediation-completed',
          event: 'compliance.remediation.completed',
          description: 'Triggered when remediation is completed',
          payload: {
            event: 'compliance.remediation.completed',
            timestamp: '2026-03-03T13:00:00Z',
            violationId: 'viol-001',
            status: 'remediated',
          },
        },
      ],
    };
  }),

  // Get SDK documentation
  getSDKDocumentation: publicProcedure.query(async () => {
    return {
      sdks: [
        {
          name: 'JavaScript/Node.js SDK',
          package: '@mortgageautomator/compliance-sdk',
          installation: 'npm install @mortgageautomator/compliance-sdk',
          documentation: 'https://docs.mortgageautomator.com/sdk/javascript',
          github: 'https://github.com/mortgageautomator/compliance-sdk-js',
        },
        {
          name: 'Python SDK',
          package: 'mortgageautomator-compliance',
          installation: 'pip install mortgageautomator-compliance',
          documentation: 'https://docs.mortgageautomator.com/sdk/python',
          github: 'https://github.com/mortgageautomator/compliance-sdk-python',
        },
        {
          name: 'Java SDK',
          package: 'com.mortgageautomator:compliance-sdk',
          installation: 'Maven: Add to pom.xml',
          documentation: 'https://docs.mortgageautomator.com/sdk/java',
          github: 'https://github.com/mortgageautomator/compliance-sdk-java',
        },
        {
          name: 'C# SDK',
          package: 'MortgageAutomator.ComplianceSDK',
          installation: 'NuGet: Install-Package MortgageAutomator.ComplianceSDK',
          documentation: 'https://docs.mortgageautomator.com/sdk/csharp',
          github: 'https://github.com/mortgageautomator/compliance-sdk-csharp',
        },
      ],
    };
  }),

  // Get rate limits and quotas
  getRateLimits: publicProcedure.query(async () => {
    return {
      rateLimits: {
        standard: {
          requestsPerHour: 1000,
          requestsPerDay: 10000,
          concurrentRequests: 10,
          description: 'Standard plan limits',
        },
        premium: {
          requestsPerHour: 10000,
          requestsPerDay: 100000,
          concurrentRequests: 100,
          description: 'Premium plan limits',
        },
        enterprise: {
          requestsPerHour: 'Unlimited',
          requestsPerDay: 'Unlimited',
          concurrentRequests: 'Unlimited',
          description: 'Enterprise plan limits',
        },
      },
      headers: {
        'X-RateLimit-Limit': 'Total requests allowed in period',
        'X-RateLimit-Remaining': 'Requests remaining in period',
        'X-RateLimit-Reset': 'Unix timestamp when limit resets',
      },
    };
  }),
});
