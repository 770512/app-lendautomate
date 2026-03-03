import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Lightbulb, TrendingDown, DollarSign, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

/**
 * Modification Recommendations Page
 * 
 * AI-powered suggestion engine showing personalized modification recommendations
 * based on market rates, payment history, and loan profile
 */

interface Recommendation {
  id: string;
  type: string;
  title: string;
  description: string;
  estimatedSavings: number;
  confidence: number;
  rationale: string;
  eligibilityFactors: Record<string, boolean>;
}

export default function ModificationRecommendations() {
  const [selectedLoan, setSelectedLoan] = useState<string>('loan_001');
  const [isLoading, setIsLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<Recommendation[]>([
    {
      id: 'rec_001',
      type: 'rate_change',
      title: 'Rate Reduction Opportunity',
      description: 'Current market rates are lower than your loan rate. Refinancing could save you money.',
      estimatedSavings: 45000,
      confidence: 92,
      rationale: 'Your excellent payment history (95%) combined with lower market rates makes you an ideal candidate for a rate reduction.',
      eligibilityFactors: {
        excellentPaymentHistory: true,
        sufficientEquity: true,
        marketRatesFavorable: true,
        minimumLoanAge: true,
      },
    },
    {
      id: 'rec_002',
      type: 'payment_modification',
      title: 'Payment Reduction Option',
      description: 'Extend your loan term to reduce monthly payments while maintaining your interest rate.',
      estimatedSavings: 5000,
      confidence: 75,
      rationale: 'Based on your strong payment history, we can restructure your loan to reduce monthly payments by extending the term.',
      eligibilityFactors: {
        goodPaymentHistory: true,
        longerTermAvailable: true,
        noRecentDelinquencies: true,
      },
    },
    {
      id: 'rec_003',
      type: 'refinance',
      title: 'Full Refinancing Opportunity',
      description: 'Refinance your entire loan at current market rates for significant savings.',
      estimatedSavings: 85000,
      confidence: 88,
      rationale: 'Significant rate differential combined with your solid payment history makes refinancing highly advantageous.',
      eligibilityFactors: {
        sufficientEquity: true,
        strongPaymentHistory: true,
        significantRateDifferential: true,
      },
    },
  ]);

  const [acceptedRecommendations, setAcceptedRecommendations] = useState<string[]>([]);

  const mockLoans = [
    { id: 'loan_001', borrowerName: 'John Smith', amount: 350000 },
    { id: 'loan_002', borrowerName: 'Jane Doe', amount: 425000 },
    { id: 'loan_003', borrowerName: 'Robert Johnson', amount: 500000 },
  ];

  const handleGenerateRecommendations = async () => {
    setIsLoading(true);
    // Simulate API call
    await new Promise((resolve) => setTimeout(resolve, 2000));
    setIsLoading(false);
  };

  const handleAcceptRecommendation = (recId: string) => {
    setAcceptedRecommendations([...acceptedRecommendations, recId]);
  };

  const handleDismissRecommendation = (recId: string) => {
    setRecommendations(recommendations.filter((r) => r.id !== recId));
  };

  const getConfidenceBadge = (confidence: number) => {
    if (confidence >= 85) {
      return <Badge className="bg-green-100 text-green-800">High Confidence ({confidence}%)</Badge>;
    }
    if (confidence >= 70) {
      return <Badge className="bg-blue-100 text-blue-800">Medium Confidence ({confidence}%)</Badge>;
    }
    return <Badge className="bg-orange-100 text-orange-800">Low Confidence ({confidence}%)</Badge>;
  };

  const getRecommendationIcon = (type: string) => {
    switch (type) {
      case 'rate_change':
        return <TrendingDown className="w-5 h-5 text-green-600" />;
      case 'payment_modification':
        return <DollarSign className="w-5 h-5 text-blue-600" />;
      case 'refinance':
        return <Lightbulb className="w-5 h-5 text-orange-600" />;
      default:
        return <Lightbulb className="w-5 h-5 text-gray-600" />;
    }
  };

  const totalPotentialSavings = recommendations.reduce((sum, r) => sum + r.estimatedSavings, 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">AI-Powered Modification Recommendations</h1>
        <p className="text-gray-600 mt-1">
          Get personalized loan modification suggestions based on your profile and market conditions
        </p>
      </div>

      {/* Loan Selection and Generate Button */}
      <Card>
        <CardHeader>
          <CardTitle>Select Loan and Generate Recommendations</CardTitle>
          <CardDescription>Choose a loan to analyze and receive AI-powered recommendations</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <label className="block text-sm font-semibold mb-2">Select Loan</label>
              <Select value={selectedLoan} onValueChange={setSelectedLoan}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {mockLoans.map((loan) => (
                    <SelectItem key={loan.id} value={loan.id}>
                      {loan.borrowerName} - ${loan.amount.toLocaleString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button onClick={handleGenerateRecommendations} disabled={isLoading} className="gap-2">
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Lightbulb className="w-4 h-4" />
                  Generate Recommendations
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Recommendations Summary */}
      {recommendations.length > 0 && (
        <Card className="border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="text-green-900">Recommendations Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-lg p-4 border border-green-200">
                <div className="text-sm text-gray-600 mb-1">Total Recommendations</div>
                <div className="text-3xl font-bold text-green-600">{recommendations.length}</div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-green-200">
                <div className="text-sm text-gray-600 mb-1">Avg Confidence Level</div>
                <div className="text-3xl font-bold text-green-600">
                  {(recommendations.reduce((sum, r) => sum + r.confidence, 0) / recommendations.length).toFixed(0)}%
                </div>
              </div>

              <div className="bg-white rounded-lg p-4 border border-green-200">
                <div className="text-sm text-gray-600 mb-1">Total Potential Savings</div>
                <div className="text-3xl font-bold text-green-600">
                  ${(totalPotentialSavings / 1000).toFixed(0)}K
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommendations List */}
      <div className="space-y-4">
        {recommendations.map((rec) => (
          <Card key={rec.id} className={acceptedRecommendations.includes(rec.id) ? 'border-green-200 bg-green-50' : ''}>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  {getRecommendationIcon(rec.type)}
                  <div className="flex-1">
                    <CardTitle className="text-lg">{rec.title}</CardTitle>
                    <CardDescription className="mt-1">{rec.description}</CardDescription>
                  </div>
                </div>
                {acceptedRecommendations.includes(rec.id) && (
                  <Badge className="bg-green-200 text-green-800">
                    <CheckCircle className="w-3 h-3 mr-1" />
                    Accepted
                  </Badge>
                )}
              </div>
            </CardHeader>

            <CardContent>
              <div className="space-y-4">
                {/* Key Metrics */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-blue-50 rounded-lg p-3 border border-blue-200">
                    <div className="text-xs text-blue-600 font-semibold mb-1">Estimated Savings</div>
                    <div className="text-2xl font-bold text-blue-900">
                      ${rec.estimatedSavings.toLocaleString()}
                    </div>
                  </div>

                  <div className="bg-purple-50 rounded-lg p-3 border border-purple-200">
                    <div className="text-xs text-purple-600 font-semibold mb-1">Confidence Level</div>
                    <div className="text-2xl font-bold text-purple-900">{rec.confidence}%</div>
                  </div>

                  <div>
                    {getConfidenceBadge(rec.confidence)}
                  </div>
                </div>

                {/* Rationale */}
                <div>
                  <h4 className="font-semibold text-sm mb-2">Why This Recommendation</h4>
                  <p className="text-sm text-gray-700">{rec.rationale}</p>
                </div>

                {/* Eligibility Factors */}
                <div>
                  <h4 className="font-semibold text-sm mb-2">Eligibility Factors</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {Object.entries(rec.eligibilityFactors).map(([factor, eligible]) => (
                      <div key={factor} className="flex items-center gap-2 text-sm">
                        <div className={`w-4 h-4 rounded flex items-center justify-center ${
                          eligible ? 'bg-green-100' : 'bg-red-100'
                        }`}>
                          <span className={eligible ? 'text-green-600' : 'text-red-600'}>
                            {eligible ? '✓' : '✗'}
                          </span>
                        </div>
                        <span className="text-gray-700">
                          {factor.replace(/_/g, ' ').charAt(0).toUpperCase() + factor.replace(/_/g, ' ').slice(1)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 pt-2">
                  {!acceptedRecommendations.includes(rec.id) ? (
                    <>
                      <Button
                        onClick={() => handleAcceptRecommendation(rec.id)}
                        className="gap-2 flex-1"
                      >
                        <CheckCircle className="w-4 h-4" />
                        Accept Recommendation
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => handleDismissRecommendation(rec.id)}
                      >
                        Dismiss
                      </Button>
                    </>
                  ) : (
                    <div className="text-sm text-green-700 font-semibold">
                      ✓ You've accepted this recommendation. A modification request has been created.
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Information Alert */}
      <Alert>
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          These recommendations are based on AI analysis of your loan profile and current market conditions. Actual terms and eligibility will be determined during the formal application process.
        </AlertDescription>
      </Alert>
    </div>
  );
}
