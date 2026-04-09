import React from 'react';
import { Text } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useAuth } from '../contexts/AuthContext';

import LoginScreen from '../screens/auth/LoginScreen';
import SignupScreen from '../screens/auth/SignupScreen';
import DashboardScreen from '../screens/loanOfficer/DashboardScreen';
import DealPipelineScreen from '../screens/loanOfficer/DealPipelineScreen';
import DealDetailScreen from '../screens/loanOfficer/DealDetailScreen';
import DelinquentLoansScreen from '../screens/collections/DelinquentLoansScreen';
import CollectionsAgentDashboardScreen from '../screens/collectionsAgent/CollectionsAgentDashboardScreen';
import LoanDetailScreen from '../screens/collections/LoanDetailScreen';
import ProfileScreen from '../screens/common/ProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Auth Stack
function AuthStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animationEnabled: true,
      }}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
    </Stack.Navigator>
  );
}

// Loan Officer Stack
function LoanOfficerTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#9ca3af',
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📊</Text>,
        }}
      />
      <Tab.Screen
        name="DealPipeline"
        component={DealPipelineScreen}
        options={{
          title: 'Deal Pipeline',
          tabBarLabel: 'Pipeline',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📋</Text>,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text>,
        }}
      />
    </Tab.Navigator>
  );
}

// Collections Agent Stack
function CollectionsAgentTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: '#2563eb',
        tabBarInactiveTintColor: '#9ca3af',
      }}
    >
      <Tab.Screen
        name="CollectionsDashboard"
        component={CollectionsAgentDashboardScreen}
        options={{
          title: 'Dashboard',
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📊</Text>,
        }}
      />
      <Tab.Screen
        name="DelinquentLoans"
        component={DelinquentLoansScreen}
        options={{
          title: 'Delinquent Loans',
          tabBarLabel: 'Delinquent',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>⚠️</Text>,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>👤</Text>,
        }}
      />
    </Tab.Navigator>
  );
}

// App Stack
function AppStack({ userRole }: { userRole: string }) {
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      {userRole === 'loan_officer' ? (
        <>
          <Stack.Screen
            name="LoanOfficerTabs"
            component={LoanOfficerTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="DealDetail"
            component={DealDetailScreen}
            options={{
              title: 'Deal Details',
              headerShown: true,
            }}
          />
        </>
      ) : (
        <>
          <Stack.Screen
            name="CollectionsAgentTabs"
            component={CollectionsAgentTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="LoanDetail"
            component={LoanDetailScreen}
            options={{
              title: 'Loan Details',
              headerShown: true,
            }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

// Root Navigator
export function RootNavigator() {
  const { isAuthenticated, user } = useAuth();

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      {isAuthenticated && user ? (
        <Stack.Screen
          name="App"
          options={{ animationEnabled: false }}
        >
          {() => <AppStack userRole={user.role} />}
        </Stack.Screen>
      ) : (
        <Stack.Screen
          name="Auth"
          component={AuthStack}
          options={{ animationEnabled: false }}
        />
      )}
    </Stack.Navigator>
  );
}
