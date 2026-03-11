'use client';
import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageCircle, Send, BookOpen, AlertCircle, Save, Loader } from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function ComplianceChatbotUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('chat');
  const [messages, setMessages] = useState<Array<{ role: string; content: string; timestamp: string }>>([
    {
      role: 'assistant',
      content: 'Hello! I\'m your Compliance Risk Assistant. I can help you with TRID, RESPA, ECOA, fair lending, disclosures, and state-specific compliance questions. What would you like to know?',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!inputValue.trim()) return;

    // Add user message
    const userMessage = {
      role: 'user',
      content: inputValue,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInputValue('');
    setIsLoading(true);

    // Simulate LLM response
    setTimeout(() => {
      const assistantMessage = {
        role: 'assistant',
        content: `Based on your question about "${inputValue}", here's the compliance guidance: TRID requires disclosure of all material loan terms. The Loan Estimate must be provided within 3 business days of application, and the Closing Disclosure must be provided at least 3 business days before closing. All APR, finance charges, and payment terms must be clearly disclosed.`,
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMessage]);
      setIsLoading(false);
    }, 1000);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <MessageCircle className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Compliance Risk Assistant</h1>
          </div>
          <p className="text-gray-600">AI-powered chatbot for real-time compliance guidance and best practices</p>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Area */}
          <div className="lg:col-span-2">
            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="chat">Chat</TabsTrigger>
                <TabsTrigger value="history">History</TabsTrigger>
              </TabsList>

              {/* Chat Tab */}
              <TabsContent value="chat" className="space-y-4">
                <Card className="h-[600px] flex flex-col">
                  <CardHeader>
                    <CardTitle>Compliance Chatbot</CardTitle>
                    <CardDescription>Ask compliance questions and get real-time guidance</CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1 overflow-y-auto mb-4">
                    <div className="space-y-4">
                      {messages.map((msg, idx) => (
                        <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                              msg.role === 'user'
                                ? 'bg-blue-600 text-white rounded-br-none'
                                : 'bg-gray-200 text-gray-900 rounded-bl-none'
                            }`}
                          >
                            <p className="text-sm">{msg.content}</p>
                            <p className="text-xs mt-1 opacity-70">{new Date(msg.timestamp).toLocaleTimeString()}</p>
                          </div>
                        </div>
                      ))}
                      {isLoading && (
                        <div className="flex justify-start">
                          <div className="bg-gray-200 text-gray-900 px-4 py-2 rounded-lg rounded-bl-none">
                            <Loader className="h-4 w-4 animate-spin" />
                          </div>
                        </div>
                      )}
                      <div ref={messagesEndRef} />
                    </div>
                  </CardContent>

                  {/* Input Area */}
                  <div className="border-t p-4">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Ask a compliance question..."
                        value={inputValue}
                        onChange={(e) => setInputValue(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
                        disabled={isLoading}
                      />
                      <Button
                        onClick={handleSendMessage}
                        disabled={isLoading || !inputValue.trim()}
                        className="bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              </TabsContent>

              {/* History Tab */}
              <TabsContent value="history" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Saved Conversations</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {[
                      { title: 'TRID Disclosure Questions', messages: 8, date: '2026-03-01' },
                      { title: 'Fair Lending Best Practices', messages: 12, date: '2026-02-28' },
                      { title: 'State-Specific Requirements', messages: 6, date: '2026-02-25' },
                    ].map((conv, idx) => (
                      <div key={idx} className="border rounded-lg p-4 hover:bg-gray-50 cursor-pointer">
                        <div className="flex justify-between items-start mb-2">
                          <p className="font-semibold">{conv.title}</p>
                          <Badge variant="outline">{conv.messages} messages</Badge>
                        </div>
                        <p className="text-sm text-gray-600">{conv.date}</p>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Quick Topics */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Quick Topics
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {['TRID', 'RESPA', 'ECOA', 'Fair Lending', 'Disclosures', 'Documentation'].map((topic) => (
                  <Button
                    key={topic}
                    variant="outline"
                    className="w-full justify-start"
                    onClick={() => setInputValue(`Tell me about ${topic} compliance requirements`)}
                  >
                    {topic}
                  </Button>
                ))}
              </CardContent>
            </Card>

            {/* Compliance Alerts */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <AlertCircle className="h-5 w-5" />
                  Alerts
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { title: 'New CFPB Guidance', severity: 'high' },
                  { title: 'Q1 Filing Due', severity: 'medium' },
                  { title: 'Training Expires', severity: 'medium' },
                ].map((alert, idx) => (
                  <div key={idx} className="border rounded p-2">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-sm font-semibold">{alert.title}</p>
                      <Badge
                        className={alert.severity === 'high' ? 'bg-red-600' : 'bg-yellow-600'}
                      >
                        {alert.severity}
                      </Badge>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Best Practices */}
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Best Practices</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex gap-2">
                  <div className="w-2 h-2 bg-blue-600 rounded-full mt-1 flex-shrink-0" />
                  <p>Maintain complete loan file documentation</p>
                </div>
                <div className="flex gap-2">
                  <div className="w-2 h-2 bg-blue-600 rounded-full mt-1 flex-shrink-0" />
                  <p>Apply consistent underwriting standards</p>
                </div>
                <div className="flex gap-2">
                  <div className="w-2 h-2 bg-blue-600 rounded-full mt-1 flex-shrink-0" />
                  <p>Monitor for fair lending compliance</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
