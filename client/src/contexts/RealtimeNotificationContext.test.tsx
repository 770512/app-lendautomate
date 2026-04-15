import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { RealtimeNotificationProvider, useRealtimeNotifications } from './RealtimeNotificationContext';
import React from 'react';

// Mock socket.io-client
vi.mock('socket.io-client', () => {
  const mockSocket = {
    on: vi.fn(),
    emit: vi.fn(),
    disconnect: vi.fn(),
    off: vi.fn(),
  };

  return {
    io: vi.fn(() => mockSocket),
    Socket: vi.fn(),
  };
});

describe('RealtimeNotificationContext', () => {
  let mockSocket: any;

  beforeEach(() => {
    vi.clearAllMocks();
    const { io } = require('socket.io-client');
    mockSocket = io();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should initialize with empty alerts and disconnected state', () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    expect(contextValue.alerts).toEqual([]);
    expect(contextValue.isConnected).toBe(false);
    expect(contextValue.unreadCount).toBe(0);
  });

  it('should set connected state to true on socket connect', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return <div>{contextValue.isConnected ? 'Connected' : 'Disconnected'}</div>;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    // Simulate socket connect
    const connectHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'connect')?.[1];
    expect(connectHandler).toBeDefined();
    connectHandler?.();

    await waitFor(() => {
      expect(contextValue.isConnected).toBe(true);
    });

    // Verify subscription was emitted
    expect(mockSocket.emit).toHaveBeenCalledWith('subscribe:notifications', {
      types: ['error_rate', 'response_time', 'sync_failed', 'rate_limit'],
    });
  });

  it('should add alert on notification:new event', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return <div>{contextValue.alerts.length} alerts</div>;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    // Simulate receiving a notification
    const notificationHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'notification:new')?.[1];
    expect(notificationHandler).toBeDefined();

    const testAlert = {
      type: 'error_rate',
      priority: 'high',
      title: 'High Error Rate',
      message: 'Error rate exceeded threshold',
    };

    notificationHandler?.(testAlert);

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(1);
      expect(contextValue.alerts[0].title).toBe('High Error Rate');
      expect(contextValue.alerts[0].severity).toBe('high');
      expect(contextValue.alerts[0].type).toBe('error_rate');
    });
  });

  it('should handle critical severity alerts', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    const notificationHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'notification:new')?.[1];

    const criticalAlert = {
      type: 'sync_failed',
      priority: 'critical',
      title: 'Critical Sync Failure',
      message: 'Integration sync has failed',
    };

    notificationHandler?.(criticalAlert);

    await waitFor(() => {
      expect(contextValue.alerts[0].severity).toBe('critical');
    });
  });

  it('should keep only last 50 alerts', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    const notificationHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'notification:new')?.[1];

    // Add 60 alerts
    for (let i = 0; i < 60; i++) {
      notificationHandler?.({
        type: 'error_rate',
        priority: 'medium',
        title: `Alert ${i}`,
        message: `Message ${i}`,
      });
    }

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(50);
    });
  });

  it('should dismiss alert by id', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    const notificationHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'notification:new')?.[1];

    notificationHandler?.({
      type: 'error_rate',
      priority: 'medium',
      title: 'Test Alert',
      message: 'Test',
    });

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(1);
    });

    const alertId = contextValue.alerts[0].id;
    contextValue.dismissAlert(alertId);

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(0);
    });
  });

  it('should clear all alerts', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    const notificationHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'notification:new')?.[1];

    // Add 3 alerts
    for (let i = 0; i < 3; i++) {
      notificationHandler?.({
        type: 'error_rate',
        priority: 'medium',
        title: `Alert ${i}`,
        message: `Message ${i}`,
      });
    }

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(3);
    });

    contextValue.clearAllAlerts();

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(0);
    });
  });

  it('should set disconnected state on disconnect', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    // Connect first
    const connectHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'connect')?.[1];
    connectHandler?.();

    await waitFor(() => {
      expect(contextValue.isConnected).toBe(true);
    });

    // Now disconnect
    const disconnectHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'disconnect')?.[1];
    disconnectHandler?.();

    await waitFor(() => {
      expect(contextValue.isConnected).toBe(false);
    });
  });

  it('should handle socket errors gracefully', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    const errorHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'error')?.[1];
    expect(errorHandler).toBeDefined();

    errorHandler?.(new Error('Socket error'));

    await waitFor(() => {
      expect(contextValue.isConnected).toBe(false);
    });
  });

  it('should disconnect socket on unmount', () => {
    const TestComponent = () => {
      useRealtimeNotifications();
      return null;
    };

    const { unmount } = render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    unmount();

    expect(mockSocket.disconnect).toHaveBeenCalled();
  });

  it('should handle malformed notification data gracefully', async () => {
    let contextValue: any;

    const TestComponent = () => {
      contextValue = useRealtimeNotifications();
      return null;
    };

    render(
      <RealtimeNotificationProvider>
        <TestComponent />
      </RealtimeNotificationProvider>
    );

    const notificationHandler = mockSocket.on.mock.calls.find((call: any) => call[0] === 'notification:new')?.[1];

    // Send malformed data
    notificationHandler?.({
      // Missing required fields
    });

    await waitFor(() => {
      expect(contextValue.alerts.length).toBe(1);
      // Should use defaults
      expect(contextValue.alerts[0].title).toBe('System Alert');
      expect(contextValue.alerts[0].message).toBe('An alert has been triggered');
      expect(contextValue.alerts[0].severity).toBe('medium');
    });
  });
});
