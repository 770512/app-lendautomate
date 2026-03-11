import React, { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChevronDown, ChevronUp, TrendingUp, AlertCircle, CheckCircle, Clock } from "lucide-react";
import { format } from "date-fns";

interface AuditTrailViewerProps {
  dealId: number;
}

export function AuditTrailViewer({ dealId }: AuditTrailViewerProps) {
  const [selectedChangeType, setSelectedChangeType] = useState<string | undefined>();
  const [currentPage, setCurrentPage] = useState(0);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { data: auditData, isLoading: auditLoading } = trpc.structuringAuditTrail.getAuditTrail.useQuery({
    dealId,
    limit: 10,
    offset: currentPage * 10,
    changeType: selectedChangeType as any,
  });

  const { data: statsData, isLoading: statsLoading } = trpc.structuringAuditTrail.getStructuringStats.useQuery({
    dealId,
  });

  const getChangeTypeIcon = (changeType: string) => {
    switch (changeType) {
      case "principal_modified":
        return <TrendingUp className="w-4 h-4 text-blue-600" />;
      case "rate_modified":
        return <TrendingUp className="w-4 h-4 text-amber-600" />;
      case "term_modified":
        return <Clock className="w-4 h-4 text-purple-600" />;
      case "structure_applied":
        return <CheckCircle className="w-4 h-4 text-green-600" />;
      case "recommendation_viewed":
        return <AlertCircle className="w-4 h-4 text-gray-600" />;
      default:
        return null;
    }
  };

  const getChangeTypeLabel = (changeType: string) => {
    return changeType
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  };

  const getChangeTypeBadgeVariant = (changeType: string) => {
    switch (changeType) {
      case "principal_modified":
        return "default";
      case "rate_modified":
        return "secondary";
      case "term_modified":
        return "outline";
      case "structure_applied":
        return "default";
      case "recommendation_viewed":
        return "secondary";
      default:
        return "default";
    }
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="timeline" className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="statistics">Statistics</TabsTrigger>
        </TabsList>

        <TabsContent value="timeline" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Structuring Changes Timeline</CardTitle>
              <CardDescription>Track all modifications to the deal structure</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filter Controls */}
              <div className="flex gap-2">
                <Select value={selectedChangeType || ""} onValueChange={(val) => {
                  setSelectedChangeType(val || undefined);
                  setCurrentPage(0);
                }}>
                  <SelectTrigger className="w-48">
                    <SelectValue placeholder="Filter by change type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">All Changes</SelectItem>
                    <SelectItem value="principal_modified">Principal Modified</SelectItem>
                    <SelectItem value="rate_modified">Rate Modified</SelectItem>
                    <SelectItem value="term_modified">Term Modified</SelectItem>
                    <SelectItem value="structure_applied">Structure Applied</SelectItem>
                    <SelectItem value="recommendation_viewed">Recommendation Viewed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Timeline */}
              <div className="space-y-3">
                {auditLoading ? (
                  <div className="text-center py-8 text-gray-500">Loading audit trail...</div>
                ) : auditData?.entries && auditData.entries.length > 0 ? (
                  auditData.entries.map((entry, index) => (
                    <div key={entry.id} className="border rounded-lg p-4 hover:bg-gray-50 transition">
                      <div
                        className="flex items-start justify-between cursor-pointer"
                        onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                      >
                        <div className="flex items-start gap-3 flex-1">
                          <div className="mt-1">{getChangeTypeIcon(entry.changeType)}</div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{getChangeTypeLabel(entry.changeType)}</span>
                              <Badge variant={getChangeTypeBadgeVariant(entry.changeType) as any}>
                                {entry.changeType}
                              </Badge>
                              {entry.approvalOddsImprovement && (
                                <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                                  +{entry.approvalOddsImprovement}% approval odds
                                </Badge>
                              )}
                            </div>
                            <div className="text-sm text-gray-600 mt-1">
                              <span>{entry.userName || "System"}</span>
                              {entry.userEmail && <span className="text-gray-500"> ({entry.userEmail})</span>}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                              {format(new Date(entry.createdAt), "MMM d, yyyy h:mm a")}
                            </div>
                          </div>
                        </div>
                        <div className="ml-2">
                          {expandedId === entry.id ? (
                            <ChevronUp className="w-5 h-5 text-gray-400" />
                          ) : (
                            <ChevronDown className="w-5 h-5 text-gray-400" />
                          )}
                        </div>
                      </div>

                      {/* Expanded Details */}
                      {expandedId === entry.id && (
                        <div className="mt-4 pt-4 border-t space-y-3">
                          {entry.reason && (
                            <div>
                              <span className="text-sm font-medium text-gray-700">Reason:</span>
                              <p className="text-sm text-gray-600">{entry.reason}</p>
                            </div>
                          )}

                          {entry.recommendationType && (
                            <div>
                              <span className="text-sm font-medium text-gray-700">Recommendation Type:</span>
                              <p className="text-sm text-gray-600">{entry.recommendationType}</p>
                            </div>
                          )}

                          {entry.previousValue && (
                            <div>
                              <span className="text-sm font-medium text-gray-700">Previous Values:</span>
                              <pre className="text-xs bg-gray-100 p-2 rounded mt-1 overflow-auto max-h-32">
                                {JSON.stringify(entry.previousValue, null, 2)}
                              </pre>
                            </div>
                          )}

                          {entry.newValue && (
                            <div>
                              <span className="text-sm font-medium text-gray-700">New Values:</span>
                              <pre className="text-xs bg-gray-100 p-2 rounded mt-1 overflow-auto max-h-32">
                                {JSON.stringify(entry.newValue, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <div className="text-center py-8 text-gray-500">No audit trail entries found</div>
                )}
              </div>

              {/* Pagination */}
              {auditData && auditData.pages > 1 && (
                <div className="flex items-center justify-between pt-4 border-t">
                  <span className="text-sm text-gray-600">
                    Page {currentPage + 1} of {auditData.pages} ({auditData.total} total changes)
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(Math.max(0, currentPage - 1))}
                      disabled={currentPage === 0}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(currentPage + 1)}
                      disabled={currentPage >= auditData.pages - 1}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="statistics" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Structuring Statistics</CardTitle>
              <CardDescription>Overview of all structure modifications</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {statsLoading ? (
                <div className="text-center py-8 text-gray-500">Loading statistics...</div>
              ) : statsData ? (
                <>
                  {/* Key Metrics */}
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="bg-blue-50 border-blue-200">
                      <CardContent className="pt-6">
                        <div className="text-3xl font-bold text-blue-900">{statsData.totalChanges}</div>
                        <p className="text-sm text-blue-700 mt-1">Total Changes</p>
                      </CardContent>
                    </Card>
                    <Card className="bg-green-50 border-green-200">
                      <CardContent className="pt-6">
                        <div className="text-3xl font-bold text-green-900">
                          +{statsData.totalApprovalOddsImprovement.toFixed(1)}%
                        </div>
                        <p className="text-sm text-green-700 mt-1">Total Approval Odds Improvement</p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Changes by Type */}
                  <div>
                    <h4 className="font-medium text-gray-900 mb-3">Changes by Type</h4>
                    <div className="space-y-2">
                      {Object.entries(statsData.changesByType).map(([type, count]) => (
                        <div key={type} className="flex items-center justify-between">
                          <span className="text-sm text-gray-600">{getChangeTypeLabel(type)}</span>
                          <div className="flex items-center gap-2">
                            <div className="w-32 bg-gray-200 rounded-full h-2">
                              <div
                                className="bg-blue-600 h-2 rounded-full"
                                style={{
                                  width: `${(count / statsData.totalChanges) * 100}%`,
                                }}
                              />
                            </div>
                            <span className="text-sm font-medium text-gray-900 w-8 text-right">{count}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Average Improvement */}
                  {statsData.averageApprovalOddsImprovement > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Average Approval Odds Improvement</h4>
                      <p className="text-2xl font-bold text-green-600">
                        +{statsData.averageApprovalOddsImprovement.toFixed(2)}%
                      </p>
                      <p className="text-sm text-gray-600 mt-1">Per structure change</p>
                    </div>
                  )}

                  {/* Recommendation Types */}
                  {statsData.recommendationTypes.length > 0 && (
                    <div>
                      <h4 className="font-medium text-gray-900 mb-2">Recommendation Types Used</h4>
                      <div className="flex flex-wrap gap-2">
                        {statsData.recommendationTypes.map((type) => (
                          <Badge key={type} variant="outline">
                            {type}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Timeline */}
                  <div className="pt-4 border-t">
                    <h4 className="font-medium text-gray-900 mb-2">Activity Timeline</h4>
                    <div className="space-y-1 text-sm text-gray-600">
                      {statsData.firstModified && (
                        <p>
                          First change: <span className="font-medium">{format(new Date(statsData.firstModified), "MMM d, yyyy")}</span>
                        </p>
                      )}
                      {statsData.lastModified && (
                        <p>
                          Last change: <span className="font-medium">{format(new Date(statsData.lastModified), "MMM d, yyyy")}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-gray-500">No statistics available</div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
