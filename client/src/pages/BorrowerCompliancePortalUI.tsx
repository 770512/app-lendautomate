'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, AlertCircle, FileText, Download, HelpCircle } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function BorrowerCompliancePortalUI() {
  const helpTemplate = useHelpTemplate('borrowers');
  const [activeTab, setActiveTab] = useState('status');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Your Loan Compliance Status</h1>
        <p className="text-gray-600 mt-2">Transparent view of your loan's compliance and your loan officer's certifications</p>
      </div>

      {/* Overall Status Card */}
      <Card className="border-2 border-green-200 bg-green-50">
        <CardContent className="pt-6">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-6 w-6 text-green-600" />
                <h2 className="text-2xl font-bold">Your Loan is Compliant</h2>
              </div>
              <p className="text-gray-700 mb-4">
                Your loan meets all regulatory requirements and was processed fairly. Compliance Score: <span className="font-bold">98.5%</span>
              </p>
              <p className="text-sm text-gray-600">Last Updated: March 3, 2026</p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-bold text-green-600">98.5%</p>
              <p className="text-sm text-gray-600">Compliance Score</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Loan Officer Certification */}
      <Card>
        <CardHeader>
          <CardTitle>Your Loan Officer's Certification</CardTitle>
          <CardDescription>Verify your loan officer's credentials and qualifications</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="p-4 border rounded-lg bg-blue-50">
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1">
                <p className="font-bold text-lg">Sarah Johnson</p>
                <p className="text-sm text-gray-600">Senior Loan Officer</p>
              </div>
              <Badge className="bg-blue-100 text-blue-800">Gold Certified</Badge>
            </div>
            <div className="grid grid-cols-3 gap-4 text-sm mb-4">
              <div>
                <p className="text-gray-600">Certification Level</p>
                <p className="font-bold">Gold</p>
              </div>
              <div>
                <p className="text-gray-600">Years Experience</p>
                <p className="font-bold">8 years</p>
              </div>
              <div>
                <p className="text-gray-600">Compliance Rating</p>
                <p className="font-bold">94.5%</p>
              </div>
            </div>
            <div className="mb-4">
              <p className="text-sm text-gray-600 mb-2">Certifications & Endorsements:</p>
              <div className="flex gap-2 flex-wrap">
                <Badge className="bg-green-100 text-green-800">Fair Lending Expert</Badge>
                <Badge className="bg-green-100 text-green-800">Disclosure Specialist</Badge>
              </div>
            </div>
            <div className="p-3 bg-white rounded border">
              <p className="text-xs text-gray-600 mb-1">Verification Code:</p>
              <p className="font-mono text-sm font-bold">CERT-2024-GOLD-12345</p>
              <p className="text-xs text-gray-600 mt-2">
                You can verify this certification at:{' '}
                <a href="#" className="text-blue-600 hover:underline">
                  app.mortgageautomator.com/verify
                </a>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="status">Compliance Status</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="help">Help & Resources</TabsTrigger>
        </TabsList>

        {/* Compliance Status Tab */}
        <TabsContent value="status">
          <div className="space-y-4">
            {[
              {
                category: 'Disclosures',
                status: 'compliant',
                score: 100,
                items: [
                  { name: 'Loan Estimate', status: 'provided' },
                  { name: 'Closing Disclosure', status: 'provided' },
                  { name: 'TRID Compliance', status: 'compliant' },
                ],
              },
              {
                category: 'Pricing',
                status: 'compliant',
                score: 99,
                items: [
                  { name: 'APR Accuracy', status: 'verified', value: '4.25%' },
                  { name: 'Pricing Parity', status: 'verified' },
                  { name: 'Fee Transparency', status: 'compliant' },
                ],
              },
              {
                category: 'Fair Lending',
                status: 'compliant',
                score: 97,
                items: [
                  { name: 'Protected Class Review', status: 'passed' },
                  { name: 'Pricing Disparity Check', status: 'passed' },
                  { name: 'Approval Rate Parity', status: 'passed' },
                ],
              },
              {
                category: 'Documentation',
                status: 'compliant',
                score: 96,
                items: [
                  { name: 'Income Verification', status: 'complete' },
                  { name: 'Asset Documentation', status: 'complete' },
                  { name: 'Credit Report', status: 'obtained' },
                ],
              },
            ].map((section) => (
              <Card key={section.category}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg">{section.category}</CardTitle>
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                      <Badge className="bg-green-100 text-green-800">Compliant</Badge>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  {section.items.map((item) => (
                    <div key={item.name} className="flex items-center justify-between p-2 border rounded">
                      <p className="text-sm">{item.name}</p>
                      <div className="flex items-center gap-2">
                        {item.value && <span className="text-sm font-bold">{item.value}</span>}
                        <Badge className="bg-green-100 text-green-800 text-xs">{item.status}</Badge>
                      </div>
                    </div>
                  ))}
                  <div className="pt-2 border-t">
                    <p className="text-xs text-gray-600">Category Score: {section.score}%</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Documents Tab */}
        <TabsContent value="documents">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Documents</CardTitle>
              <CardDescription>All required disclosures and documentation for your loan</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {[
                {
                  name: 'Loan Estimate',
                  type: 'Disclosure',
                  date: 'Feb 15, 2026',
                  status: 'provided',
                },
                {
                  name: 'Closing Disclosure',
                  type: 'Disclosure',
                  date: 'Feb 28, 2026',
                  status: 'provided',
                },
                {
                  name: 'TILA Disclosure',
                  type: 'Disclosure',
                  date: 'Feb 15, 2026',
                  status: 'provided',
                },
                {
                  name: 'ECOA Notice',
                  type: 'Disclosure',
                  date: 'Feb 15, 2026',
                  status: 'provided',
                },
                {
                  name: 'Privacy Policy',
                  type: 'Disclosure',
                  date: 'Feb 15, 2026',
                  status: 'provided',
                },
              ].map((doc) => (
                <div key={doc.name} className="p-4 border rounded-lg flex items-center justify-between">
                  <div className="flex items-start gap-3 flex-1">
                    <FileText className="h-5 w-5 text-blue-600 mt-1" />
                    <div>
                      <p className="font-medium text-sm">{doc.name}</p>
                      <p className="text-xs text-gray-600">{doc.type} • Provided {doc.date}</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" className="gap-2">
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Timeline Tab */}
        <TabsContent value="timeline">
          <Card>
            <CardHeader>
              <CardTitle>Loan Processing Timeline</CardTitle>
              <CardDescription>Your loan's compliance journey from application to closing</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {[
                  {
                    date: 'Jan 15, 2026',
                    event: 'Application Submitted',
                    description: 'Loan application received and processed',
                    status: 'completed',
                  },
                  {
                    date: 'Jan 20, 2026',
                    event: 'Pre-Qualification Completed',
                    description: 'Initial qualification review completed',
                    status: 'completed',
                  },
                  {
                    date: 'Feb 15, 2026',
                    event: 'Loan Estimate Provided',
                    description: 'Loan Estimate provided within 3 business days',
                    status: 'completed',
                  },
                  {
                    date: 'Feb 20, 2026',
                    event: 'Underwriting Review',
                    description: 'Comprehensive underwriting review completed',
                    status: 'completed',
                  },
                  {
                    date: 'Feb 25, 2026',
                    event: 'Appraisal Completed',
                    description: 'Property appraisal ordered and completed',
                    status: 'completed',
                  },
                  {
                    date: 'Feb 28, 2026',
                    event: 'Closing Disclosure Provided',
                    description: 'Closing Disclosure provided 3 days before closing',
                    status: 'completed',
                  },
                  {
                    date: 'Mar 3, 2026',
                    event: 'Loan Closed',
                    description: 'Loan successfully closed and funded',
                    status: 'completed',
                  },
                ].map((item, index) => (
                  <div key={index} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <div className="w-4 h-4 rounded-full bg-green-600 border-2 border-white"></div>
                      {index < 6 && <div className="w-0.5 h-12 bg-green-200"></div>}
                    </div>
                    <div className="pb-4">
                      <p className="font-medium text-sm">{item.event}</p>
                      <p className="text-xs text-gray-600">{item.date}</p>
                      <p className="text-sm text-gray-700 mt-1">{item.description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Help & Resources Tab */}
        <TabsContent value="help">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Frequently Asked Questions</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    q: 'What is the Loan Estimate?',
                    a: 'The Loan Estimate is a document that provides important details about your loan, including the loan amount, interest rate, monthly payment, and estimated closing costs.',
                  },
                  {
                    q: 'What is the Closing Disclosure?',
                    a: 'The Closing Disclosure is a final document showing the actual terms and costs of your loan. You must receive this at least 3 business days before closing.',
                  },
                  {
                    q: 'How is my APR calculated?',
                    a: 'The Annual Percentage Rate (APR) includes the interest rate plus other costs or fees involved in procuring the loan.',
                  },
                  {
                    q: 'What is Fair Lending?',
                    a: 'Fair lending means we cannot discriminate based on protected characteristics such as race, color, religion, national origin, sex, marital status, age, or receipt of public assistance.',
                  },
                ].map((item, index) => (
                  <div key={index} className="p-3 border rounded-lg">
                    <p className="font-medium text-sm mb-2">{item.q}</p>
                    <p className="text-sm text-gray-700">{item.a}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Glossary of Terms</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[
                  { term: 'APR', def: 'Annual Percentage Rate - the yearly cost of a loan including interest and fees' },
                  { term: 'TILA', def: 'Truth in Lending Act - federal law requiring clear disclosure of loan terms' },
                  { term: 'TRID', def: 'TILA-RESPA Integrated Disclosure - combined Loan Estimate and Closing Disclosure' },
                  { term: 'ECOA', def: 'Equal Credit Opportunity Act - federal law prohibiting lending discrimination' },
                ].map((item) => (
                  <div key={item.term} className="p-2 border rounded">
                    <p className="font-medium text-sm">{item.term}</p>
                    <p className="text-xs text-gray-600">{item.def}</p>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Need More Help?</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Button className="w-full gap-2">
                  <HelpCircle className="h-4 w-4" />
                  Contact Support
                </Button>
                <Button variant="outline" className="w-full">
                  Download Full Compliance Report
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
