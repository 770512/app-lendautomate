import { useState, useMemo, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { useWebSocket, WebSocketEventType } from "@/hooks/useWebSocket";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, TrendingUp, Zap, Target, Wifi, WifiOff } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";

export function AdminModelComparison() {
  const [selectedModelIds, setSelectedModelIds] = useState<number[]>([]);
  const [comparisonName, setComparisonName] = useState("");
  const [wsStatus, setWsStatus] = useState<string>("Connecting...");
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Queries
  const modelsQuery = (trpc as any).modelComparison.listModels.useQuery({});
  const comparisonHistoryQuery = (trpc as any).modelComparison.getComparisonHistory.useQuery({});
  const compareModelsMutation = (trpc as any).modelComparison.compareModels.useMutation();
  const setProductionMutation = (trpc as any).modelComparison.setAsProduction.useMutation();

  // WebSocket connection
  const ws = useWebSocket({
    tenantId: 1, // Default tenant ID
    userId: undefined,
    eventTypes: [
      WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      WebSocketEventType.MODEL_METRICS_INVALIDATED,
      WebSocketEventType.COMPARISON_INVALIDATED,
    ],
    autoConnect: true,
  });

  // Update status based on WebSocket connection
  useEffect(() => {
    setWsStatus(ws.isConnected ? "Connected" : "Disconnected");
  }, [ws.isConnected]);

  // Listen for cache invalidation events
  useEffect(() => {
    const unsubscribeConfig = ws.on(
      WebSocketEventType.MODEL_CONFIG_INVALIDATED,
      (msg) => {
        console.log("[AdminModelComparison] Model config invalidated:", msg.data);
        setLastUpdate(new Date());
        // Refresh models list
        modelsQuery.refetch();
      }
    );

    const unsubscribeMetrics = ws.on(
      WebSocketEventType.MODEL_METRICS_INVALIDATED,
      (msg) => {
        console.log("[AdminModelComparison] Model metrics invalidated:", msg.data);
        setLastUpdate(new Date());
        // Refresh models list to get updated metrics
        modelsQuery.refetch();
      }
    );

    const unsubscribeComparison = ws.on(
      WebSocketEventType.COMPARISON_INVALIDATED,
      (msg) => {
        console.log("[AdminModelComparison] Comparison invalidated:", msg.data);
        setLastUpdate(new Date());
        // Refresh comparison history
        comparisonHistoryQuery.refetch();
      }
    );

    return () => {
      unsubscribeConfig();
      unsubscribeMetrics();
      unsubscribeComparison();
    };
  }, [ws, modelsQuery, comparisonHistoryQuery]);

  const models = modelsQuery.data || [];
  const comparisonHistory = comparisonHistoryQuery.data || [];

  // Get metrics for selected models
  const selectedModels = useMemo(
    () => models.filter((m: any) => selectedModelIds.includes(m.id)),
    [models, selectedModelIds]
  );

  const handleAddModel = (modelId: number) => {
    if (!selectedModelIds.includes(modelId)) {
      setSelectedModelIds([...selectedModelIds, modelId]);
    }
  };

  const handleRemoveModel = (modelId: number) => {
    setSelectedModelIds(selectedModelIds.filter((id) => id !== modelId));
  };

  const handleCompare = async () => {
    if (selectedModelIds.length < 2) {
      alert("Please select at least 2 models to compare");
      return;
    }

    try {
      const result = await compareModelsMutation.mutateAsync({
        modelIds: selectedModelIds,
        comparisonName: comparisonName || undefined,
      });

      // Clear selection after successful comparison
      setSelectedModelIds([]);
      setComparisonName("");

      // Refresh history
      comparisonHistoryQuery.refetch();

      alert("Comparison completed successfully!");
    } catch (error) {
      alert(`Failed to compare models: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  };

  const handleSetProduction = async (modelId: number) => {
    try {
      await setProductionMutation.mutateAsync({ modelId });
      modelsQuery.refetch();
      alert("Model set as production successfully!");
    } catch (error) {
      alert(`Failed to set model as production: ${error instanceof Error ? error.message : "Unknown error"}`);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with WebSocket Status */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Model Comparison</h1>
          <p className="text-muted-foreground">
            Compare and evaluate different AI scoring models side-by-side
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ws.isConnected ? (
            <Badge className="bg-green-600 flex items-center gap-1">
              <Wifi className="w-3 h-3" />
              {wsStatus}
            </Badge>
          ) : (
            <Badge variant="destructive" className="flex items-center gap-1">
              <WifiOff className="w-3 h-3" />
              {wsStatus}
            </Badge>
          )}
        </div>
      </div>
      {lastUpdate && (
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            Last update: {lastUpdate.toLocaleTimeString()}
          </AlertDescription>
        </Alert>
      )}

      {/* Model Selection & Comparison */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Available Models */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Available Models</CardTitle>
            <CardDescription>
              Select models to compare their performance metrics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {modelsQuery.isLoading ? (
              <p className="text-sm text-muted-foreground">Loading models...</p>
            ) : models.length === 0 ? (
              <p className="text-sm text-muted-foreground">No models registered yet</p>
            ) : (
              <div className="space-y-2">
                {models.map((model: any) => (
                  <div
                    key={model.id}
                    className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50"
                  >
                    <div className="flex-1">
                      <div className="font-medium">{model.name}</div>
                      <div className="text-sm text-muted-foreground">
                        v{model.version} • {model.modelType.replace(/_/g, " ")}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {model.isProduction && (
                        <Badge variant="default">Production</Badge>
                      )}
                      <Badge variant="outline">{model.status}</Badge>
                      {selectedModelIds.includes(model.id) ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleRemoveModel(model.id)}
                        >
                          Remove
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAddModel(model.id)}
                        >
                          Select
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Comparison Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Compare Models</CardTitle>
            <CardDescription>
              {selectedModelIds.length} model{selectedModelIds.length !== 1 ? "s" : ""} selected
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-sm font-medium">Comparison Name (Optional)</label>
              <input
                type="text"
                placeholder="e.g., v1.0 vs v2.0"
                value={comparisonName}
                onChange={(e) => setComparisonName(e.target.value)}
                className="w-full px-3 py-2 border rounded-md text-sm mt-1"
              />
            </div>

            <div className="space-y-2">
              <h4 className="text-sm font-medium">Selected Models:</h4>
              {selectedModelIds.length === 0 ? (
                <p className="text-xs text-muted-foreground">No models selected</p>
              ) : (
                <div className="space-y-1">
                  {selectedModels.map((model: any) => (
                    <div key={model.id} className="text-xs p-2 bg-muted rounded">
                      {model.name} v{model.version}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Button
              onClick={handleCompare}
              disabled={selectedModelIds.length < 2 || compareModelsMutation.isPending}
              className="w-full"
            >
              {compareModelsMutation.isPending ? "Comparing..." : "Run Comparison"}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="models" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="models">All Models</TabsTrigger>
          <TabsTrigger value="history">Comparison History</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        {/* All Models Tab */}
        <TabsContent value="models" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Model Registry</CardTitle>
              <CardDescription>
                All registered AI models and their current status
              </CardDescription>
            </CardHeader>
            <CardContent>
              {modelsQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Version</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Production</TableHead>
                        <TableHead>Created</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {models.map((model: any) => (
                        <TableRow key={model.id}>
                          <TableCell className="font-medium">{model.name}</TableCell>
                          <TableCell className="text-sm">
                            {model.modelType.replace(/_/g, " ")}
                          </TableCell>
                          <TableCell className="text-sm">v{model.version}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{model.status}</Badge>
                          </TableCell>
                          <TableCell>
                            {model.isProduction ? (
                              <Badge variant="default">Yes</Badge>
                            ) : (
                              <Badge variant="secondary">No</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-sm">
                            {new Date(model.createdAt).toLocaleDateString()}
                          </TableCell>
                          <TableCell>
                            {!model.isProduction && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleSetProduction(model.id)}
                                disabled={setProductionMutation.isPending}
                              >
                                Set Production
                              </Button>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Comparison History Tab */}
        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Comparison History</CardTitle>
              <CardDescription>
                Previous model comparisons and their results
              </CardDescription>
            </CardHeader>
            <CardContent>
              {comparisonHistoryQuery.isLoading ? (
                <p className="text-sm text-muted-foreground">Loading...</p>
              ) : comparisonHistory.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No comparisons yet. Select models and run a comparison to get started.
                </p>
              ) : (
                <div className="space-y-4">
                  {comparisonHistory.map((comparison: any) => (
                    <Card key={comparison.id} className="border-l-4 border-l-blue-500">
                      <CardContent className="pt-6">
                        <div className="space-y-3">
                          <div>
                            <h4 className="font-semibold">{comparison.comparisonName}</h4>
                            <p className="text-sm text-muted-foreground">
                              {new Date(comparison.createdAt).toLocaleDateString()} •{" "}
                              {comparison.sampleSize} borrowers analyzed
                            </p>
                          </div>

                          {comparison.winnerModelName && (
                            <div className="flex items-center gap-2 p-2 bg-green-50 rounded">
                              <TrendingUp className="w-4 h-4 text-green-600" />
                              <span className="text-sm text-green-700">
                                Winner: <strong>{comparison.winnerModelName}</strong>
                              </span>
                            </div>
                          )}

                          {comparison.recommendations && (
                            <div className="text-sm whitespace-pre-wrap text-muted-foreground">
                              {comparison.recommendations}
                            </div>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Insights Tab */}
        <TabsContent value="insights" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Comparison Insights</CardTitle>
              <CardDescription>
                Key findings and recommendations from model comparisons
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {comparisonHistory.length === 0 ? (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    No comparisons available yet. Run a model comparison to see insights.
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="space-y-4">
                  {/* Performance Summary */}
                  <div className="grid gap-4 md:grid-cols-3">
                    <Card>
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-2 mb-2">
                          <Zap className="w-4 h-4 text-yellow-600" />
                          <span className="text-sm font-medium">Total Comparisons</span>
                        </div>
                        <div className="text-2xl font-bold">{comparisonHistory.length}</div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-2 mb-2">
                          <Target className="w-4 h-4 text-blue-600" />
                          <span className="text-sm font-medium">Borrowers Analyzed</span>
                        </div>
                        <div className="text-2xl font-bold">
                          {comparisonHistory.reduce((sum: any, c: any) => sum + (c.sampleSize || 0), 0)}
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="pt-6">
                        <div className="flex items-center gap-2 mb-2">
                          <TrendingUp className="w-4 h-4 text-green-600" />
                          <span className="text-sm font-medium">Best Performer</span>
                        </div>
                        <div className="text-sm font-semibold truncate">
                          {comparisonHistory.find((c: any) => c.winnerModelName)?.winnerModelName ||
                            "N/A"}
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Latest Recommendations */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Latest Recommendations</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {comparisonHistory[0]?.recommendations ? (
                        <div className="text-sm whitespace-pre-wrap text-muted-foreground">
                          {comparisonHistory[0].recommendations}
                        </div>
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          No recommendations available
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
