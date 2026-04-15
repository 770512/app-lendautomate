/**
 * AI Score Display Component
 * Shows credit score, risk rating, and recommendations in deal origination
 */

import React from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, AlertTriangle, AlertCircle, XCircle, TrendingUp, Zap } from 'lucide-react';
import { trpc } from '@/lib/trpc';

interface AIScoreDisplayProps {
  borrowerId: string;
  loanAmount: number;
  loanTerm: number;
  loanType: string;
  propertyValue?: number;
  onScoreReady?: (score: any) => void;
}

export function AIScoreDisplay({
  borrowerId,
  loanAmount,
  loanTerm,
  loanType,
  propertyValue,
  onScoreReady,
}: AIScoreDisplayProps) {
  const [isScoring, setIsScoring] = React.useState(false);

  // Fetch AI score
  const { data: score, isLoading, refetch } = trpc.ai.getFullAssessment.useQuery(
    { borrowerId },
    { enabled: !!borrowerId }
  );

  // Score borrower mutation
  const scoreMutation = trpc.ai.scoreBorrower.useMutation({
    onSuccess: (data: any) => {
      setIsScoring(false);
      onScoreReady?.(data);
      refetch();
    },
    onError: (error: any) => {
      setIsScoring(false);
      console.error('Scoring failed:', error);
    },
  });

  const handleRunScore = () => {
    setIsScoring(true);
    scoreMutation.mutate({
      borrowerId,
      loanAmount,
      loanTerm,
      loanType,
      propertyValue,
    });
  };

  const getRiskColor = (rating: string) => {
    switch (rating) {
      case 'low':
        return { bg: 'bg-green-50', border: 'border-green-200', text: 'text-green-800', badge: 'bg-green-100 text-green-800' };
      case 'medium':
        return { bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-800', badge: 'bg-yellow-100 text-yellow-800' };
      case 'high':
        return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-800', badge: 'bg-orange-100 text-orange-800' };
      case 'critical':
        return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-800', badge: 'bg-red-100 text-red-800' };
      default:
        return { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-800', badge: 'bg-gray-100 text-gray-800' };
    }
  };

  const getRiskIcon = (rating: string) => {
    switch (rating) {
      case 'low':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'medium':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
      case 'high':
        return <AlertCircle className="w-5 h-5 text-orange-600" />;
      case 'critical':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return null;
    }
  };

  if (!borrowerId) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>AI Risk Assessment</CardTitle>
          <CardDescription>Select a borrower to view AI-powered risk analysis</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>AI Risk Assessment</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">Loading assessment...</div>
        </CardContent>
      </Card>
    );
  }

  if (!score) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>AI Risk Assessment</CardTitle>
          <CardDescription>No assessment available yet</CardDescription>
        </CardHeader>
        <CardContent>
          <button
            onClick={handleRunScore}
            disabled={isScoring}
            className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            {isScoring ? 'Scoring...' : 'Run AI Assessment'}
          </button>
        </CardContent>
      </Card>
    );
  }

  const colors = getRiskColor(score.riskRating);

  return (
    <div className="space-y-4">
      {/* Main Score Card */}
      <Card className={`border-2 ${colors.border}`}>
        <CardHeader className={colors.bg}>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>AI Risk Assessment</CardTitle>
              <CardDescription>Real-time AI-powered borrower analysis</CardDescription>
            </div>
            {getRiskIcon(score.riskRating)}
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* Credit Score */}
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-1">Credit Score</p>
              <p className="text-3xl font-bold">{score.creditScore}</p>
              <p className="text-xs text-gray-500">Out of 850</p>
            </div>

            {/* Risk Score */}
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-1">Risk Score</p>
              <p className="text-3xl font-bold">{score.riskScore}</p>
              <p className="text-xs text-gray-500">0-100 scale</p>
            </div>

            {/* Risk Rating */}
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-1">Risk Rating</p>
              <Badge className={colors.badge}>
                {score.riskRating.charAt(0).toUpperCase() + score.riskRating.slice(1)}
              </Badge>
            </div>

            {/* Approval Probability */}
            <div className="text-center">
              <p className="text-sm text-gray-600 mb-1">Approval Probability</p>
              <p className="text-3xl font-bold">{score.approvalProbability}%</p>
              <p className="text-xs text-gray-500">Estimated</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Risk Factors */}
      {score.riskFactors && score.riskFactors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Risk Factors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {score.riskFactors.map((factor: any, idx: number) => (
                <div key={idx} className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
                  <div className="flex-shrink-0 mt-1">
                    {factor.severity === 'high' ? (
                      <AlertCircle className="w-5 h-5 text-red-600" />
                    ) : factor.severity === 'medium' ? (
                      <AlertTriangle className="w-5 h-5 text-yellow-600" />
                    ) : (
                      <TrendingUp className="w-5 h-5 text-blue-600" />
                    )}
                  </div>
                  <div className="flex-1">
                    <p className="font-medium text-sm">{factor.name}</p>
                    <p className="text-sm text-gray-600">{factor.description}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {factor.severity}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recommendations */}
      {score.recommendations && score.recommendations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">AI Recommendations</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {score.recommendations.map((rec: string, idx: number) => (
                <div key={idx} className="flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-green-600 mt-1 flex-shrink-0" />
                  <p className="text-sm">{rec}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Alert for High Risk */}
      {(score.riskRating === 'high' || score.riskRating === 'critical') && (
        <Alert className="border-red-200 bg-red-50">
          <AlertCircle className="h-4 w-4 text-red-600" />
          <AlertDescription className="text-red-800">
            This borrower presents elevated risk. Manual underwriting review is recommended before proceeding.
          </AlertDescription>
        </Alert>
      )}

      {/* Generated At */}
      <div className="text-xs text-gray-500 text-right">
        Assessment generated: {new Date(score.generatedAt).toLocaleString()}
      </div>
    </div>
  );
}

/**
 * Quick Score Preview (for quick checks without full assessment)
 */
export function AIQuickScorePreview({
  creditScore,
  annualIncome,
  existingDebts,
  loanAmount,
  propertyValue,
}: {
  creditScore: number;
  annualIncome: number;
  existingDebts: number;
  loanAmount: number;
  propertyValue?: number;
}) {
  const { data: quickScore } = trpc.ai.quickScore.useQuery(
    {
      creditScore,
      annualIncome,
      existingDebts,
      loanAmount,
      propertyValue,
    },
    { enabled: creditScore > 0 }
  );

  if (!quickScore) return null;

  const colors = quickScore.riskRating === 'low' ? 'bg-green-50 border-green-200' : quickScore.riskRating === 'medium' ? 'bg-yellow-50 border-yellow-200' : 'bg-red-50 border-red-200';

  return (
    <Card className={`border ${colors}`}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-600">Quick Risk Assessment</p>
            <p className="text-2xl font-bold">{quickScore.riskScore}</p>
          </div>
          <div className="text-right">
            <Badge>{quickScore.riskRating}</Badge>
            <p className="text-sm text-gray-600 mt-2">{quickScore.approvalProbability}% approval</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
