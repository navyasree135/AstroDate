import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import 'react-native-reanimated';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { updateOnlineStatus } from '@/lib/online-status';
import { supabase } from '@/lib/supabase';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const pathname = usePathname();
  const router = useRouter();
  const segments = useSegments();
  const [isLoading, setIsLoading] = useState(true);
  const didRedirectRef = useRef<boolean>(false);

  const isInOnboarding = segments.some(segment =>
    segment === 'onboarding' || segment?.includes('onboarding')
  );
  const isAtIndex = pathname === '/';
  const isInTabs = segments[0] === '(tabs)';
  const isProtectedRoute = !isInOnboarding && !isAtIndex;

  useEffect(() => {
    // Check if user is already logged in on app startup
    const checkUserSession = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          console.error('Session check error:', error);
          setIsLoading(false);
          return;
        }

        if (session?.user?.id) {
          if (isInOnboarding) {
            // User is in onboarding (signup flow) - keep them signed in to complete onboarding
            setIsLoading(false);
            return;
          }

          // User is NOT in onboarding - verify they exist in database (login flow)
          // If they do, keep session persisted
          
          const { data: profile, error: profileError } = await supabase
            .from('user_profiles')
            .select('user_id')
            .eq('user_id', session.user.id)
            .single();

          if (profileError || !profile) {
            // User session exists but user not in database - sign out
            console.warn('⚠️ Session invalid - user not found in database, signing out');
            await supabase.auth.signOut();
            setIsLoading(false);
            return;
          }

          // User is valid and verified - session will persist automatically
          // Only redirect to /(tabs) if we're not already inside the tabs group
          if (!isInTabs && !didRedirectRef.current) {
            didRedirectRef.current = true;
            setTimeout(() => {
              router.replace('/(tabs)');
            }, 100);
          }
        } else {
          // No session - redirect away from protected screens
          didRedirectRef.current = false;
          if (isProtectedRoute) {
            router.replace('/onboarding/login');
          }
          setIsLoading(false);
        }
      } catch (error) {
        console.error('Error checking session:', error);
        setIsLoading(false);
      }
    };

    // Listen for auth state changes during login
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user?.id && _event === 'SIGNED_IN') {
        // User just signed in
        if (isInOnboarding) {
          // User is in onboarding flow (signup) - allow them to proceed without verification
          // They will create user_profiles entry in basic-details
          setIsLoading(false);
          return;
        }

        // User is NOT in onboarding - verify they exist in database (login flow only)
        supabase
          .from('user_profiles')
          .select('user_id')
          .eq('user_id', session.user.id)
          .single()
          .then(({ data: profile, error: profileError }) => {
            if (profileError || !profile) {
              console.warn('⚠️ User signed in but not found in database');
              supabase.auth.signOut();
              setIsLoading(false);
              return;
            }
            
            // User is verified in database - session will persist automatically
            // Redirect to home if not already inside tabs
            if (!isInTabs && !didRedirectRef.current) {
              didRedirectRef.current = true;
              setTimeout(() => {
                router.replace('/(tabs)');
              }, 100);
            }
            setIsLoading(false);
          });
      } else if (_event === 'SIGNED_OUT') {
        // User signed out
        didRedirectRef.current = false;
        if (isProtectedRoute) {
          router.replace('/onboarding/login');
        }
        setIsLoading(false);
      }
    });

    // Check session on mount
    checkUserSession();

    return () => {
      subscription?.unsubscribe();
    };
  }, [router, segments]);

  // Track app state and update online status
  useEffect(() => {
    let statusUpdateInterval: ReturnType<typeof setInterval> | null = null;

    const handleAppStateChange = async (nextAppState: AppStateStatus) => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      if (nextAppState === 'active') {
        // App is active - set user as online
        console.log('📱 App became active - setting user online');
        await updateOnlineStatus(true);
        
        // Update last_seen every 2 minutes while app is active
        statusUpdateInterval = setInterval(async () => {
          await updateOnlineStatus(true);
        }, 2 * 60 * 1000); // Every 2 minutes
      } else if (nextAppState === 'background' || nextAppState === 'inactive') {
        // App went to background - set user as offline
        console.log('📱 App went to background - setting user offline');
        if (statusUpdateInterval) {
          clearInterval(statusUpdateInterval);
          statusUpdateInterval = null;
        }
        await updateOnlineStatus(false);
      }
    };

    // Set initial online status when app starts
    const setInitialStatus = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        console.log('📱 App started - setting user online');
        await updateOnlineStatus(true);
        
        // Start periodic updates
        statusUpdateInterval = setInterval(async () => {
          await updateOnlineStatus(true);
        }, 2 * 60 * 1000); // Every 2 minutes
      }
    };

    setInitialStatus();

    // Listen to app state changes
    const subscription = AppState.addEventListener('change', handleAppStateChange);

    return () => {
      subscription?.remove();
      if (statusUpdateInterval) {
        clearInterval(statusUpdateInterval);
      }
      // Set offline when component unmounts (app closes)
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (user) {
          updateOnlineStatus(false).catch(console.error);
        }
      });
    };
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
        <Stack
          screenOptions={{
            contentStyle: {
              backgroundColor: Platform.OS === 'android' ? '#1A0B2E' : undefined,
            },
          }}>
          <Stack.Screen name="index" options={{ headerShown: false }} />
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding/login" options={{ headerShown: false }} />
          <Stack.Screen name="onboarding/onboarding_ques" options={{ headerShown: false }} />
          <Stack.Screen name="profile-details" options={{ headerShown: false, animation: 'fade', gestureEnabled: true }} />
          <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
        </Stack>
        <StatusBar
          style="auto"
          translucent={false}
          backgroundColor={Platform.OS === 'android' ? '#1A0B2E' : undefined}
        />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}