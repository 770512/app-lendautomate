import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Mail, Copy } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

interface EmailDigestPreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function EmailDigestPreview({ open, onOpenChange }: EmailDigestPreviewProps) {
  const { data: preview, isLoading } = trpc.emailDigest.getPreview.useQuery(undefined, {
    enabled: open,
  });

  const handleCopyHtml = () => {
    if (preview?.html) {
      navigator.clipboard.writeText(preview.html);
      toast.success("HTML copied to clipboard");
    }
  };

  const handleCopyText = () => {
    if (preview?.text) {
      navigator.clipboard.writeText(preview.text);
      toast.success("Text copied to clipboard");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5" />
            Email Digest Preview
          </DialogTitle>
          <DialogDescription>
            {preview?.subject}
          </DialogDescription>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="text-muted-foreground">Loading preview...</div>
          </div>
        ) : preview ? (
          <Tabs defaultValue="html" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="html">HTML View</TabsTrigger>
              <TabsTrigger value="text">Text View</TabsTrigger>
            </TabsList>

            <TabsContent value="html" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  {preview.totalCount} notifications ({preview.unreadCount} unread)
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyHtml}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy HTML
                </Button>
              </div>
              <ScrollArea className="h-[500px] border rounded-lg p-4 bg-muted/50">
                <div
                  dangerouslySetInnerHTML={{ __html: preview.html }}
                  className="prose prose-sm max-w-none dark:prose-invert"
                />
              </ScrollArea>
            </TabsContent>

            <TabsContent value="text" className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-sm text-muted-foreground">
                  Plain text version
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleCopyText}
                >
                  <Copy className="w-4 h-4 mr-2" />
                  Copy Text
                </Button>
              </div>
              <ScrollArea className="h-[500px] border rounded-lg p-4 bg-muted/50 font-mono text-sm">
                <pre className="whitespace-pre-wrap break-words">
                  {preview.text}
                </pre>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        ) : null}

        <div className="flex justify-end gap-2 pt-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
