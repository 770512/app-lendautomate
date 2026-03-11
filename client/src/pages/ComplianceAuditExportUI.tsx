'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Download, Shield, CheckCircle, Clock, FileText } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceAuditExportUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('exports');

  return (
    <div className="space-y-6 p-6">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div>
        <h1 className="text-3xl font-bold">Compliance Audit Export</h1>
        <p className="text-gray-600 mt-2">Generate and manage regulatory-grade audit trails with digital signatures</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="exports">Exports</TabsTrigger>
          <TabsTrigger value="generate">Generate</TabsTrigger>
          <TabsTrigger value="attestations">Attestations</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>

        {/* Exports Tab */}
        <TabsContent value="exports">
          <Card>
            <CardHeader>
              <CardTitle>Export History</CardTitle>
              <CardDescription>Previous audit trail exports</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {[
                  {
                    id: 'export-001',
                    date: '2024-02-28',
                    exportedBy: 'admin@mortgageautomator.com',
                    entries: 1250,
                    format: 'PDF',
                    status: 'completed',
                    signature: 'sig_abc123...',
                    integrityStatus: 'verified',
                  },
                  {
                    id: 'export-002',
                    date: '2024-02-21',
                    exportedBy: 'compliance@mortgageautomator.com',
                    entries: 2100,
                    format: 'JSON',
                    status: 'completed',
                    signature: 'sig_def456...',
                    integrityStatus: 'verified',
                  },
                  {
                    id: 'export-003',
                    date: '2024-02-14',
                    exportedBy: 'admin@mortgageautomator.com',
                    entries: 1850,
                    format: 'CSV',
                    status: 'completed',
                    signature: 'sig_ghi789...',
                    integrityStatus: 'verified',
                  },
                ].map((exp) => (
                  <div key={exp.id} className="p-4 border rounded-lg">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-medium">{exp.id}</p>
                        <p className="text-sm text-gray-600">{exp.date} • {exp.exportedBy}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge className="bg-green-100 text-green-800">
                          <CheckCircle className="h-3 w-3 mr-1" />
                          {exp.status}
                        </Badge>
                        <Badge className="bg-blue-100 text-blue-800">{exp.format}</Badge>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-sm mb-3">
                      <div>
                        <p className="text-gray-600">Entries</p>
                        <p className="font-medium">{exp.entries}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Digital Signature</p>
                        <p className="font-mono text-xs">{exp.signature}</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Integrity</p>
                        <p className="font-medium text-green-600">{exp.integrityStatus}</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="gap-1">
                        <Download className="h-4 w-4" />
                        Download
                      </Button>
                      <Button variant="outline" size="sm" className="gap-1">
                        <Shield className="h-4 w-4" />
                        Verify
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Generate Tab */}
        <TabsContent value="generate">
          <Card>
            <CardHeader>
              <CardTitle>Generate New Audit Export</CardTitle>
              <CardDescription>Create a new regulatory-grade audit trail export</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">Export Format</label>
                <div className="space-y-2">
                  {['PDF', 'JSON', 'CSV'].map((format) => (
                    <div key={format} className="flex items-center gap-2">
                      <input type="radio" name="format" value={format} defaultChecked={format === 'PDF'} />
                      <label className="text-sm">{format}</label>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Date Range</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-600">Start Date</label>
                    <input type="date" className="w-full px-3 py-2 border rounded-lg" />
                  </div>
                  <div>
                    <label className="text-xs text-gray-600">End Date</label>
                    <input type="date" className="w-full px-3 py-2 border rounded-lg" />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">Options</label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="signature" defaultChecked />
                    <label htmlFor="signature" className="text-sm">
                      Include Digital Signature
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="certificate" defaultChecked />
                    <label htmlFor="certificate" className="text-sm">
                      Include Certificate Chain
                    </label>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="checkbox" id="tamper" defaultChecked />
                    <label htmlFor="tamper" className="text-sm">
                      Include Tamper-Proof Hash
                    </label>
                  </div>
                </div>
              </div>

              <Button className="w-full">Generate Export</Button>
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>Recent Audit Trail</CardTitle>
              <CardDescription>Latest audit trail entries</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left py-2 px-3">Timestamp</th>
                      <th className="text-left py-2 px-3">Actor</th>
                      <th className="text-left py-2 px-3">Action</th>
                      <th className="text-left py-2 px-3">Resource</th>
                      <th className="text-left py-2 px-3">IP Address</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        timestamp: '2024-03-03 12:30:00',
                        actor: 'admin@mortgageautomator.com',
                        action: 'LOAN_APPROVED',
                        resource: 'LOAN-001',
                        ip: '192.168.1.100',
                      },
                      {
                        timestamp: '2024-03-03 11:45:00',
                        actor: 'compliance@mortgageautomator.com',
                        action: 'FLAG_RESOLVED',
                        resource: 'FLAG-001',
                        ip: '192.168.1.101',
                      },
                      {
                        timestamp: '2024-03-03 10:15:00',
                        actor: 'admin@mortgageautomator.com',
                        action: 'REPORT_GENERATED',
                        resource: 'REPORT-001',
                        ip: '192.168.1.100',
                      },
                    ].map((entry, idx) => (
                      <tr key={idx} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-3 text-xs">{entry.timestamp}</td>
                        <td className="py-3 px-3 text-xs">{entry.actor}</td>
                        <td className="py-3 px-3 text-xs font-medium">{entry.action}</td>
                        <td className="py-3 px-3 text-xs">{entry.resource}</td>
                        <td className="py-3 px-3 text-xs">{entry.ip}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Attestations Tab */}
        <TabsContent value="attestations">
          <Card>
            <CardHeader>
              <CardTitle>Compliance Attestations</CardTitle>
              <CardDescription>Signed compliance attestations and certifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button className="w-full">Create New Attestation</Button>

              {[
                {
                  id: 'attestation-001',
                  type: 'Annual',
                  description: '2024 Annual Compliance Attestation',
                  attestedBy: 'John Smith',
                  date: '2024-02-28',
                  status: 'signed',
                  signature: 'sig_abc123...',
                },
                {
                  id: 'attestation-002',
                  type: 'Quarterly',
                  description: 'Q1 2024 Compliance Attestation',
                  attestedBy: 'Sarah Johnson',
                  date: '2024-02-21',
                  status: 'signed',
                  signature: 'sig_def456...',
                },
              ].map((att) => (
                <div key={att.id} className="p-4 border rounded-lg">
                  <div className="flex items-start justify-between mb-2">
                    <div>
                      <p className="font-medium">{att.description}</p>
                      <p className="text-sm text-gray-600">
                        {att.type} • {att.date} • {att.attestedBy}
                      </p>
                    </div>
                    <Badge className="bg-green-100 text-green-800">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      {att.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-600 mb-2">
                    <strong>Signature:</strong> {att.signature}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm">
                      View
                    </Button>
                    <Button variant="outline" size="sm">
                      Verify Signature
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Audit Retention Policy</CardTitle>
                <CardDescription>Configure how long audit trails are retained</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    label: 'Retention Period',
                    value: '7 years',
                    description: 'Keep all audit entries for 7 years',
                  },
                  {
                    label: 'Archive After',
                    value: '1 year',
                    description: 'Move to archive storage after 1 year',
                  },
                  {
                    label: 'Encryption',
                    value: 'AES-256',
                    description: 'Encrypt archived audit trails',
                  },
                ].map((item) => (
                  <div key={item.label} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium text-sm">{item.label}</p>
                      <p className="text-xs text-gray-600">{item.description}</p>
                    </div>
                    <p className="font-medium">{item.value}</p>
                  </div>
                ))}
                <Button className="w-full">Update Policy</Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Digital Signature Settings</CardTitle>
                <CardDescription>Configure digital signature and certificate options</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <label className="block text-sm font-medium">Signing Algorithm</label>
                  <select className="w-full px-3 py-2 border rounded-lg">
                    <option>SHA-256 with RSA</option>
                    <option>SHA-512 with RSA</option>
                    <option>ECDSA</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-medium">Certificate Authority</label>
                  <select className="w-full px-3 py-2 border rounded-lg">
                    <option>DigiCert</option>
                    <option>GlobalSign</option>
                    <option>Sectigo</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input type="checkbox" id="timestamp" defaultChecked />
                  <label htmlFor="timestamp" className="text-sm">
                    Include Tamper-Proof Timestamps
                  </label>
                </div>
                <Button className="w-full">Save Settings</Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
