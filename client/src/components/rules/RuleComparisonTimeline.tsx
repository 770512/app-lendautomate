import { useState, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChevronDown, ChevronUp, Copy, Download } from 'lucide-react';

export interface RuleVersion {
  versionNumber: number;
  createdAt: string;
  createdBy: string;
  conditions: Record<string, any>;
  action: string;
  description: string;
}

export interface RuleComparisonTimelineProps {
  ruleName: string;
  versions: RuleVersion[];
  onCompare?: (v1: number, v2: number) => void;
}

/**
 * Syntax Highlighter for JSON conditions
 */
function SyntaxHighlightedCode({ code }: { code: string }) {
  const highlighted = code
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g, (match) => {
      let cls = 'number';
      if (/^"/.test(match)) {
        if (/:$/.test(match)) {
          cls = 'key';
        } else {
          cls = 'string';
        }
      } else if (/true|false/.test(match)) {
        cls = 'boolean';
      } else if (/null/.test(match)) {
        cls = 'null';
      }
      return `<span class="syntax-${cls}">${match}</span>`;
    });

  return (
    <pre className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto text-sm font-mono">
      <code dangerouslySetInnerHTML={{ __html: highlighted }} />
      <style>{`
        .syntax-key { color: #9cdcfe; }
        .syntax-string { color: #ce9178; }
        .syntax-number { color: #b5cea8; }
        .syntax-boolean { color: #569cd6; }
        .syntax-null { color: #569cd6; }
      `}</style>
    </pre>
  );
}

/**
 * Diff View Component
 */
function DiffView({ current, previous }: { current: string; previous: string }) {
  const currentLines = current.split('\n');
  const previousLines = previous.split('\n');

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-4">
        {/* Previous Version */}
        <div>
          <p className="text-xs font-semibold text-gray-600 mb-2">Previous Version</p>
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-xs font-mono overflow-x-auto">
            {previousLines.map((line, idx) => (
              <div key={idx} className="text-red-700">
                <span className="text-red-400">- </span>
                {line}
              </div>
            ))}
          </div>
        </div>

        {/* Current Version */}
        <div>
          <p className="text-xs font-semibold text-gray-600 mb-2">Current Version</p>
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 text-xs font-mono overflow-x-auto">
            {currentLines.map((line, idx) => (
              <div key={idx} className="text-green-700">
                <span className="text-green-400">+ </span>
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Rule Comparison Timeline Component
 */
export function RuleComparisonTimeline({
  ruleName,
  versions,
  onCompare,
}: RuleComparisonTimelineProps) {
  const [expandedVersions, setExpandedVersions] = useState<Set<number>>(new Set());
  const [selectedVersions, setSelectedVersions] = useState<[number | null, number | null]>([null, null]);
  const [viewMode, setViewMode] = useState<'timeline' | 'diff'>('timeline');

  const sortedVersions = useMemo(() => {
    return [...versions].sort((a, b) => b.versionNumber - a.versionNumber);
  }, [versions]);

  const toggleExpanded = (versionNumber: number) => {
    setExpandedVersions((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(versionNumber)) {
        newSet.delete(versionNumber);
      } else {
        newSet.add(versionNumber);
      }
      return newSet;
    });
  };

  const selectVersionForComparison = (versionNumber: number) => {
    setSelectedVersions((prev) => {
      if (prev[0] === null) {
        return [versionNumber, null];
      } else if (prev[1] === null) {
        return [prev[0], versionNumber];
      } else {
        return [versionNumber, null];
      }
    });
  };

  const handleCompare = () => {
    if (selectedVersions[0] !== null && selectedVersions[1] !== null) {
      onCompare?.(selectedVersions[0], selectedVersions[1]);
      setViewMode('diff');
    }
  };

  const getVersionData = (versionNumber: number) => {
    return sortedVersions.find((v) => v.versionNumber === versionNumber);
  };

  const currentVersion = getVersionData(selectedVersions[0] || 0);
  const previousVersion = getVersionData(selectedVersions[1] || 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">{ruleName} - Version History</h2>
        <p className="text-gray-600 mt-1">Compare rule versions and track changes over time</p>
      </div>

      {/* Tabs */}
      <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as 'timeline' | 'diff')} className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="timeline">Timeline</TabsTrigger>
          <TabsTrigger value="diff" disabled={selectedVersions[0] === null || selectedVersions[1] === null}>
            Comparison
          </TabsTrigger>
        </TabsList>

        {/* Timeline View */}
        <TabsContent value="timeline" className="space-y-4">
          <div className="space-y-4">
            {sortedVersions.map((version, index) => (
              <Card key={version.versionNumber} className="border-gray-200">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <Badge className="bg-blue-100 text-blue-800">v{version.versionNumber}</Badge>
                        <span className="text-sm text-gray-600">
                          {new Date(version.createdAt).toLocaleDateString()} at{' '}
                          {new Date(version.createdAt).toLocaleTimeString()}
                        </span>
                        <span className="text-sm text-gray-500">by {version.createdBy}</span>
                      </div>
                      <p className="text-sm text-gray-700">{version.description}</p>
                    </div>
                    <button
                      onClick={() => toggleExpanded(version.versionNumber)}
                      className="ml-2 p-1 hover:bg-gray-100 rounded"
                    >
                      {expandedVersions.has(version.versionNumber) ? (
                        <ChevronUp className="w-5 h-5 text-gray-600" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-600" />
                      )}
                    </button>
                  </div>
                </CardHeader>

                {/* Expanded Content */}
                {expandedVersions.has(version.versionNumber) && (
                  <CardContent className="space-y-4 border-t pt-4">
                    {/* Action */}
                    <div>
                      <p className="text-sm font-semibold text-gray-700 mb-2">Action</p>
                      <Badge variant="outline">{version.action}</Badge>
                    </div>

                    {/* Conditions */}
                    <div>
                      <p className="text-sm font-semibold text-gray-700 mb-2">Conditions</p>
                      <SyntaxHighlightedCode code={JSON.stringify(version.conditions, null, 2)} />
                    </div>

                    {/* Comparison Buttons */}
                    <div className="flex gap-2 pt-2">
                      <Button
                        variant={selectedVersions[0] === version.versionNumber ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => selectVersionForComparison(version.versionNumber)}
                        className="flex-1"
                      >
                        {selectedVersions[0] === version.versionNumber ? '✓ Selected (From)' : 'Select as From'}
                      </Button>
                      <Button
                        variant={selectedVersions[1] === version.versionNumber ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => selectVersionForComparison(version.versionNumber)}
                        className="flex-1"
                      >
                        {selectedVersions[1] === version.versionNumber ? '✓ Selected (To)' : 'Select as To'}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const json = JSON.stringify(version.conditions, null, 2);
                          navigator.clipboard.writeText(json);
                        }}
                      >
                        <Copy className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                )}

                {/* Timeline Connector */}
                {index < sortedVersions.length - 1 && (
                  <div className="flex justify-center py-2">
                    <div className="w-0.5 h-6 bg-gray-300"></div>
                  </div>
                )}
              </Card>
            ))}
          </div>

          {/* Comparison Actions */}
          {selectedVersions[0] !== null && selectedVersions[1] !== null && (
            <Card className="bg-blue-50 border-blue-200">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-gray-900">
                      Ready to compare v{selectedVersions[0]} vs v{selectedVersions[1]}
                    </p>
                    <p className="text-sm text-gray-600">Click "Compare" to see the detailed diff</p>
                  </div>
                  <Button onClick={handleCompare} className="bg-blue-600 hover:bg-blue-700">
                    Compare Versions
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Diff View */}
        <TabsContent value="diff" className="space-y-4">
          {currentVersion && previousVersion && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Version Comparison</CardTitle>
                  <CardDescription>
                    Comparing v{selectedVersions[0]} (from) vs v{selectedVersions[1]} (to)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <DiffView
                    current={JSON.stringify(currentVersion.conditions, null, 2)}
                    previous={JSON.stringify(previousVersion.conditions, null, 2)}
                  />
                </CardContent>
              </Card>

              {/* Summary */}
              <Card className="bg-gray-50">
                <CardHeader>
                  <CardTitle className="text-base">Change Summary</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-xs text-gray-600 mb-1">From Version</p>
                      <p className="font-semibold text-gray-900">v{selectedVersions[0]}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(currentVersion.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600 mb-1">To Version</p>
                      <p className="font-semibold text-gray-900">v{selectedVersions[1]}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(previousVersion.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2 border-t">
                    <p className="text-sm font-semibold text-gray-700 mb-2">Action Changes</p>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-red-50 p-3 rounded">
                        <p className="text-xs text-gray-600">Previous</p>
                        <p className="font-mono text-sm text-red-700">{previousVersion.action}</p>
                      </div>
                      <div className="bg-green-50 p-3 rounded">
                        <p className="text-xs text-gray-600">Current</p>
                        <p className="font-mono text-sm text-green-700">{currentVersion.action}</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
