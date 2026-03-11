import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
import { DollarSign, FileText, CheckCircle, AlertCircle, TrendingUp } from 'lucide-react';
// import { useAuth } from '@/lib/auth';

export function BonusPayoutAutomation() {
  // const { user } = useAuth();
  const [selectedBatch, setSelectedBatch] = useState<number | null>(null);

  // Mock data for bonus payroll
  const batches = [
    {
      id: 1,
      batchDate: '2026-03-01',
      totalAmount: 50000,
      totalTaxWithholding: 14325,
      totalNetAmount: 35675,
      status: 'completed',
      payrollProvider: 'adp',
      processedAt: '2026-03-02',
      itemCount: 8,
    },
    {
      id: 2,
      batchDate: '2026-02-01',
      totalAmount: 45000,
      totalTaxWithholding: 12870,
      totalNetAmount: 32130,
      status: 'completed',
      payrollProvider: 'adp',
      processedAt: '2026-02-02',
      itemCount: 7,
    },
    {
      id: 3,
      batchDate: '2026-04-01',
      totalAmount: 55000,
      totalTaxWithholding: 15735,
      totalNetAmount: 39265,
      status: 'approved',
      payrollProvider: 'manual',
      processedAt: null,
      itemCount: 9,
    },
  ];

  const batchDetails = {
    id: 1,
    batchDate: '2026-03-01',
    totalAmount: 50000,
    totalTaxWithholding: 14325,
    totalNetAmount: 35675,
    status: 'completed',
    items: [
      {
        id: 1,
        officerId: 101,
        officerName: 'Jane Doe',
        bonusAmount: 6500,
        federalTax: 1430,
        stateTax: 325,
        ficaTax: 497.25,
        totalTax: 2252.25,
        netAmount: 4247.75,
        paymentMethod: 'direct_deposit',
        status: 'completed',
      },
      {
        id: 2,
        officerId: 102,
        officerName: 'Mike Johnson',
        bonusAmount: 5800,
        federalTax: 1276,
        stateTax: 290,
        ficaTax: 443.7,
        totalTax: 2009.7,
        netAmount: 3790.3,
        paymentMethod: 'direct_deposit',
        status: 'completed',
      },
      {
        id: 3,
        officerId: 103,
        officerName: 'Sarah Smith',
        bonusAmount: 6200,
        federalTax: 1364,
        stateTax: 310,
        ficaTax: 473.3,
        totalTax: 2147.3,
        netAmount: 4052.7,
        paymentMethod: 'direct_deposit',
        status: 'completed',
      },
    ],
  };

  const taxPreview = {
    itemBreakdown: [
      {
        officerId: 101,
        bonusAmount: 6500,
        federalTax: 1430,
        ficaTax: 497.25,
        stateTax: 325,
        totalTax: 2252.25,
        netAmount: 4247.75,
        effectiveTaxRate: 34.65,
      },
    ],
    totals: {
      totalBonus: 50000,
      totalFederalTax: 11000,
      totalFicaTax: 3825,
      totalStateTax: 2500,
      totalTax: 14325,
      totalNet: 35675,
    },
    averageEffectiveTaxRate: 28.65,
  };

  const w2Records = [
    {
      id: 1,
      officerId: 101,
      officerName: 'Jane Doe',
      taxYear: 2025,
      grossBonusAmount: 24000,
      federalTaxWithheld: 5280,
      stateTaxWithheld: 1200,
      ficaWithheld: 1836,
      totalTaxWithheld: 8316,
      w2FormGenerated: true,
      w2FiledDate: '2026-02-15',
    },
    {
      id: 2,
      officerId: 102,
      officerName: 'Mike Johnson',
      taxYear: 2025,
      grossBonusAmount: 22000,
      federalTaxWithheld: 4840,
      stateTaxWithheld: 1100,
      ficaWithheld: 1683,
      totalTaxWithheld: 7623,
      w2FormGenerated: true,
      w2FiledDate: '2026-02-15',
    },
  ];

  const payrollHistory = [
    { month: 'Jan', amount: 45000, processed: true },
    { month: 'Feb', amount: 50000, processed: true },
    { month: 'Mar', amount: 48000, processed: true },
    { month: 'Apr', amount: 55000, processed: false },
  ];

  const COLORS = ['#3b82f6', '#10b981', '#f59e0b'];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Bonus Payout Automation</h1>
          <p className="text-muted-foreground mt-2">
            Automated payroll processing with tax calculations and W2 reporting
          </p>
        </div>
        <Button>Create New Batch</Button>
      </div>

      <Tabs defaultValue="batches" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="batches">Batches</TabsTrigger>
          <TabsTrigger value="taxes">Tax Preview</TabsTrigger>
          <TabsTrigger value="w2">W2 Records</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        {/* Batches Tab */}
        <TabsContent value="batches" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">Total Processed</div>
                    <div className="text-2xl font-bold">${(batches.filter(b => b.status === 'completed').reduce((sum, b) => sum + b.totalAmount, 0) / 1000).toFixed(0)}K</div>
                  </div>
                  <DollarSign className="w-8 h-8 text-blue-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">Tax Withheld</div>
                    <div className="text-2xl font-bold">${(batches.filter(b => b.status === 'completed').reduce((sum, b) => sum + b.totalTaxWithholding, 0) / 1000).toFixed(0)}K</div>
                  </div>
                  <FileText className="w-8 h-8 text-green-600" />
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">Net Paid</div>
                    <div className="text-2xl font-bold">${(batches.filter(b => b.status === 'completed').reduce((sum, b) => sum + b.totalNetAmount, 0) / 1000).toFixed(0)}K</div>
                  </div>
                  <TrendingUp className="w-8 h-8 text-purple-600" />
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-3">
            {batches.map((batch) => (
              <Card key={batch.id} className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setSelectedBatch(batch.id)}>
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <DollarSign className="w-5 h-5" />
                        Batch {batch.id} - {batch.batchDate}
                      </CardTitle>
                      <CardDescription>{batch.itemCount} officers</CardDescription>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      batch.status === 'completed' ? 'bg-green-100 text-green-700' :
                      batch.status === 'approved' ? 'bg-blue-100 text-blue-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {batch.status.toUpperCase()}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div>
                      <div className="text-muted-foreground">Gross Amount</div>
                      <div className="font-medium text-lg">${batch.totalAmount.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Tax Withheld</div>
                      <div className="font-medium text-lg text-red-600">${batch.totalTaxWithholding.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Net Amount</div>
                      <div className="font-medium text-lg text-green-600">${batch.totalNetAmount.toLocaleString()}</div>
                    </div>
                  </div>
                  {batch.status === 'approved' && (
                    <div className="mt-4 flex gap-2">
                      <Button size="sm">Process Batch</Button>
                      <Button size="sm" variant="outline">Cancel</Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Tax Preview Tab */}
        <TabsContent value="taxes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Tax Calculation Preview</CardTitle>
              <CardDescription>Detailed tax breakdown for current batch</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                <div className="border rounded-lg p-3 bg-blue-50">
                  <div className="text-sm text-muted-foreground">Total Bonus</div>
                  <div className="text-2xl font-bold text-blue-600">${taxPreview.totals.totalBonus.toLocaleString()}</div>
                </div>
                <div className="border rounded-lg p-3 bg-red-50">
                  <div className="text-sm text-muted-foreground">Federal Tax (22%)</div>
                  <div className="text-2xl font-bold text-red-600">${taxPreview.totals.totalFederalTax.toLocaleString()}</div>
                </div>
                <div className="border rounded-lg p-3 bg-orange-50">
                  <div className="text-sm text-muted-foreground">FICA (7.65%)</div>
                  <div className="text-2xl font-bold text-orange-600">${taxPreview.totals.totalFicaTax.toLocaleString()}</div>
                </div>
                <div className="border rounded-lg p-3 bg-yellow-50">
                  <div className="text-sm text-muted-foreground">State Tax (5%)</div>
                  <div className="text-2xl font-bold text-yellow-600">${taxPreview.totals.totalStateTax.toLocaleString()}</div>
                </div>
                <div className="border rounded-lg p-3 bg-gray-50">
                  <div className="text-sm text-muted-foreground">Total Tax</div>
                  <div className="text-2xl font-bold text-gray-600">${taxPreview.totals.totalTax.toLocaleString()}</div>
                </div>
                <div className="border rounded-lg p-3 bg-green-50">
                  <div className="text-sm text-muted-foreground">Net Amount</div>
                  <div className="text-2xl font-bold text-green-600">${taxPreview.totals.totalNet.toLocaleString()}</div>
                </div>
              </div>

              <div className="border rounded-lg p-4 bg-blue-50">
                <div className="text-sm font-medium text-blue-900">Average Effective Tax Rate</div>
                <div className="text-3xl font-bold text-blue-600 mt-1">{taxPreview.averageEffectiveTaxRate.toFixed(2)}%</div>
              </div>

              <div className="mt-4">
                <h3 className="font-semibold mb-3">Tax Breakdown by Officer</h3>
                <div className="space-y-2">
                  {batchDetails.items.slice(0, 3).map((item) => (
                    <div key={item.id} className="border rounded p-3">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium">{item.officerName}</span>
                        <span className="text-sm text-muted-foreground">{((item.totalTax / item.bonusAmount) * 100).toFixed(2)}% tax rate</span>
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-xs">
                        <div>Gross: ${item.bonusAmount.toLocaleString()}</div>
                        <div>Federal: ${item.federalTax.toLocaleString()}</div>
                        <div>FICA: ${item.ficaTax.toLocaleString()}</div>
                        <div>Net: ${item.netAmount.toLocaleString()}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* W2 Records Tab */}
        <TabsContent value="w2" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>W2 Tax Records</CardTitle>
              <CardDescription>Annual W2 forms for bonus payouts</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {w2Records.map((record) => (
                <div key={record.id} className="border rounded-lg p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="font-semibold">{record.officerName}</h3>
                      <p className="text-sm text-muted-foreground">Tax Year {record.taxYear}</p>
                    </div>
                    {record.w2FormGenerated && (
                      <span className="flex items-center gap-1 text-xs bg-green-100 text-green-700 px-2 py-1 rounded">
                        <CheckCircle className="w-3 h-3" />
                        Generated
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm mb-3">
                    <div>
                      <div className="text-muted-foreground">Gross Bonus</div>
                      <div className="font-medium">${record.grossBonusAmount.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">Federal Tax</div>
                      <div className="font-medium">${record.federalTaxWithheld.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">FICA Tax</div>
                      <div className="font-medium">${record.ficaWithheld.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground">State Tax</div>
                      <div className="font-medium">${record.stateTaxWithheld.toLocaleString()}</div>
                    </div>
                  </div>

                  {record.w2FiledDate && (
                    <div className="text-xs text-muted-foreground mb-3">Filed: {record.w2FiledDate}</div>
                  )}

                  <div className="flex gap-2">
                    <Button size="sm" variant="outline">Download W2</Button>
                    <Button size="sm" variant="outline">View Details</Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Generate W2 Records</CardTitle>
              <CardDescription>Create W2 forms for selected tax year</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium">Tax Year</label>
                  <select className="w-full mt-1 border rounded px-3 py-2">
                    <option>2026</option>
                    <option>2025</option>
                    <option>2024</option>
                  </select>
                </div>
                <Button className="w-full">Generate W2 Records</Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Payroll History</CardTitle>
              <CardDescription>Monthly bonus payout history</CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={payrollHistory}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                  <Bar dataKey="amount" fill="#3b82f6" name="Payout Amount" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Batch Processing Status</CardTitle>
              <CardDescription>Status of all payroll batches</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {batches.map((batch) => (
                  <div key={batch.id} className="flex items-center justify-between p-3 border rounded">
                    <div>
                      <div className="font-medium">{batch.batchDate}</div>
                      <div className="text-sm text-muted-foreground">${batch.totalAmount.toLocaleString()}</div>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                      batch.status === 'completed' ? 'bg-green-100 text-green-700' :
                      batch.status === 'approved' ? 'bg-blue-100 text-blue-700' :
                      'bg-yellow-100 text-yellow-700'
                    }`}>
                      {batch.status}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
