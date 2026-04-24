import { getAstroDetails } from '@/lib/astro-details';
import { fetchFinalMatches } from '@/lib/matching';
import { supabase } from '@/lib/supabase';
import { getUserPhotos } from '@/lib/user-photos';
import { getUserProfile } from '@/lib/user-profile';
import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import LottieView from 'lottie-react-native';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

type LikeProfile = {
  id: string;
  name: string;
  age?: number;
  distance?: string;
  likedTime?: string;
  compatibility?: number;
  isSuperlikeSent?: boolean;
  image: any;
};

export default function LikesScreen() {
  const router = useRouter();
  const [selectedTab, setSelectedTab] = useState<'likes' | 'superlikes' | 'sent'>('likes');
  const [likesData, setLikesData] = useState<LikeProfile[]>([]);
  const [superlikesData, setSuperlikesData] = useState<LikeProfile[]>([]);
  const [likesSentData, setLikesSentData] = useState<LikeProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const stars = useMemo(() => {
    return Array.from({ length: 100 }).map((_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      size: Math.random() * 2 + 0.5,
      opacity: Math.random() * 0.8 + 0.2,
    }));
  }, []);

  // Format time ago
  const formatTimeAgo = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  // Fetch likes data
  useEffect(() => {
    const fetchLikesData = async () => {
      try {
        setLoading(true);
        const { data: sessionData } = await supabase.auth.getSession();
        const currentUserId = sessionData?.session?.user?.id;
        const matchesResult = await fetchFinalMatches();

        // Fetch users who liked me (normal likes only)
        if (currentUserId) {
          const { data: likedRows, error: likedRowsError } = await supabase
            .from('user_likes')
            .select('user_id, created_at')
            .eq('liked_user_id', currentUserId)
            .eq('action_type', 'like')
            .order('created_at', { ascending: false });

          if (!likedRowsError && likedRows) {
            const latestLikeByUser = new Map<string, string>();
            for (const row of likedRows as any[]) {
              if (!latestLikeByUser.has(row.user_id)) {
                latestLikeByUser.set(row.user_id, row.created_at);
              }
            }

            const likesProfiles = await Promise.all(
              Array.from(latestLikeByUser.entries()).map(async ([userId, createdAt]) => {
              try {
                // Get user profile
                const profileResult = await getUserProfile(userId);
                if (!profileResult.success || !profileResult.data) return null;

                // Get astro details for age calculation
                const astroResult = await getAstroDetails(userId);
                let age: number | undefined;
                if (astroResult.success && astroResult.data?.birth_date) {
                  const birthDate = new Date(astroResult.data.birth_date);
                  const today = new Date();
                  age = today.getFullYear() - birthDate.getFullYear();
                  const monthDiff = today.getMonth() - birthDate.getMonth();
                  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                    age--;
                  }
                }

                // Get primary photo
                const photosResult = await getUserPhotos(userId);
                const primaryPhoto = photosResult.success && photosResult.data
                  ? photosResult.data.find((p: any) => p.is_primary) || photosResult.data[0]
                  : null;

                // Get compatibility score from matches
                const match = matchesResult.find((m: any) => m.match_user_id === userId);

                return {
                  id: userId,
                  name: profileResult.data.full_name || 'User',
                  age: age,
                  distance: profileResult.data.location || 'Location not set',
                  likedTime: createdAt ? formatTimeAgo(createdAt) : undefined,
                  compatibility: match ? Math.round(Number(match.final_match_score ?? 0)) : undefined,
                  image: primaryPhoto?.photo_url 
                    ? { uri: primaryPhoto.photo_url } 
                    : require('@/assets/images/sydney.jpg'),
                };
              } catch (error) {
                console.error(`Error fetching profile for ${userId}:`, error);
                return null;
              }
              })
            );
            setLikesData(likesProfiles.filter((p) => p !== null) as LikeProfile[]);
          }
        }

        // Fetch users who superliked me
        if (currentUserId) {
          const { data: superlikedRows, error: superlikedError } = await supabase
            .from('user_likes')
            .select('user_id, created_at')
            .eq('liked_user_id', currentUserId)
            .eq('action_type', 'super_like')
            .order('created_at', { ascending: false });

          if (!superlikedError && superlikedRows) {
            const latestSuperlikeByUser = new Map<string, string>();
            for (const row of superlikedRows as any[]) {
              if (!latestSuperlikeByUser.has(row.user_id)) {
                latestSuperlikeByUser.set(row.user_id, row.created_at);
              }
            }

            const superlikedProfiles = await Promise.all(
              Array.from(latestSuperlikeByUser.entries()).map(async ([userId, createdAt]) => {
                try {
                  const profileResult = await getUserProfile(userId);
                  if (!profileResult.success || !profileResult.data) return null;

                  const astroResult = await getAstroDetails(userId);
                  let age: number | undefined;
                  if (astroResult.success && astroResult.data?.birth_date) {
                    const birthDate = new Date(astroResult.data.birth_date);
                    const today = new Date();
                    age = today.getFullYear() - birthDate.getFullYear();
                    const monthDiff = today.getMonth() - birthDate.getMonth();
                    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                      age--;
                    }
                  }

                  const photosResult = await getUserPhotos(userId);
                  const primaryPhoto = photosResult.success && photosResult.data
                    ? photosResult.data.find((p: any) => p.is_primary) || photosResult.data[0]
                    : null;

                  const match = matchesResult.find((m: any) => m.match_user_id === userId);

                  return {
                    id: userId,
                    name: profileResult.data.full_name || 'User',
                    age,
                    distance: profileResult.data.location || 'Location not set',
                    likedTime: createdAt ? formatTimeAgo(createdAt) : undefined,
                    compatibility: match ? Math.round(Number(match.final_match_score ?? 0)) : undefined,
                    image: primaryPhoto?.photo_url
                      ? { uri: primaryPhoto.photo_url }
                      : require('@/assets/images/sydney.jpg'),
                  };
                } catch (error) {
                  console.error(`Error fetching superliked profile for ${userId}:`, error);
                  return null;
                }
              })
            );

            setSuperlikesData(superlikedProfiles.filter((p) => p !== null) as LikeProfile[]);
          }
        }

        // Fetch likes/superlikes I sent (source of truth for sent badge state)
        if (currentUserId) {
          const { data: sentRows, error: sentRowsError } = await supabase
            .from('user_likes')
            .select('liked_user_id, action_type, updated_at, created_at')
            .eq('user_id', currentUserId)
            .in('action_type', ['like', 'super_like'])
            .order('updated_at', { ascending: false });

          if (!sentRowsError && sentRows) {
            // Keep latest action per liked user (upsert can update action_type)
            const latestSentByUser = new Map<string, { actionType: string; createdAt?: string }>();
            for (const row of sentRows as any[]) {
              if (!latestSentByUser.has(row.liked_user_id)) {
                latestSentByUser.set(row.liked_user_id, {
                  actionType: row.action_type,
                  createdAt: row.created_at,
                });
              }
            }

            const sentEntries = Array.from(latestSentByUser.entries());
            const sentProfiles = await Promise.all(
              sentEntries.map(async ([userId, sentMeta]) => {
              try {
                // Get user profile
                const profileResult = await getUserProfile(userId);
                if (!profileResult.success || !profileResult.data) return null;

                // Get astro details for age calculation
                const astroResult = await getAstroDetails(userId);
                let age: number | undefined;
                if (astroResult.success && astroResult.data?.birth_date) {
                  const birthDate = new Date(astroResult.data.birth_date);
                  const today = new Date();
                  age = today.getFullYear() - birthDate.getFullYear();
                  const monthDiff = today.getMonth() - birthDate.getMonth();
                  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                    age--;
                  }
                }

                // Get primary photo
                const photosResult = await getUserPhotos(userId);
                const primaryPhoto = photosResult.success && photosResult.data
                  ? photosResult.data.find((p: any) => p.is_primary) || photosResult.data[0]
                  : null;

                // Get compatibility score from matches
                const match = matchesResult.find((m: any) => m.match_user_id === userId);

                return {
                  id: userId,
                  name: profileResult.data.full_name || 'User',
                  age: age,
                  distance: profileResult.data.location || 'Location not set',
                  likedTime: sentMeta.createdAt ? formatTimeAgo(sentMeta.createdAt) : undefined,
                  compatibility: match ? Math.round(Number(match.final_match_score ?? 0)) : undefined,
                  isSuperlikeSent: sentMeta.actionType === 'super_like',
                  image: primaryPhoto?.photo_url 
                    ? { uri: primaryPhoto.photo_url } 
                    : require('@/assets/images/sydney.jpg'),
                };
              } catch (error) {
                console.error(`Error fetching profile for ${userId}:`, error);
                return null;
              }
              })
            );
            setLikesSentData(sentProfiles.filter((p) => p !== null) as LikeProfile[]);
          }
        }

      } catch (error) {
        console.error('Error fetching likes data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchLikesData();
  }, []);

  // Refresh Likes sent every time the tab is opened
  useEffect(() => {
    if (selectedTab !== 'sent') return;

    const fetchLatestSentLikes = async () => {
      try {
        setLoading(true);

        const { data: sessionData } = await supabase.auth.getSession();
        const currentUserId = sessionData?.session?.user?.id;
        if (!currentUserId) {
          setLikesSentData([]);
          return;
        }

        const matchesResult = await fetchFinalMatches();
        const { data: sentRows, error: sentRowsError } = await supabase
          .from('user_likes')
          .select('liked_user_id, action_type, updated_at, created_at')
          .eq('user_id', currentUserId)
          .in('action_type', ['like', 'super_like'])
          .order('updated_at', { ascending: false });

        if (sentRowsError || !sentRows) {
          setLikesSentData([]);
          return;
        }

        // Keep latest action per liked user (upsert can update action_type)
        const latestSentByUser = new Map<string, { actionType: string; createdAt?: string }>();
        for (const row of sentRows as any[]) {
          if (!latestSentByUser.has(row.liked_user_id)) {
            latestSentByUser.set(row.liked_user_id, {
              actionType: row.action_type,
              createdAt: row.created_at,
            });
          }
        }

        const sentEntries = Array.from(latestSentByUser.entries());
        const sentProfiles = await Promise.all(
          sentEntries.map(async ([userId, sentMeta]) => {
            try {
              const profileResult = await getUserProfile(userId);
              if (!profileResult.success || !profileResult.data) return null;

              const astroResult = await getAstroDetails(userId);
              let age: number | undefined;
              if (astroResult.success && astroResult.data?.birth_date) {
                const birthDate = new Date(astroResult.data.birth_date);
                const today = new Date();
                age = today.getFullYear() - birthDate.getFullYear();
                const monthDiff = today.getMonth() - birthDate.getMonth();
                if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
                  age--;
                }
              }

              const photosResult = await getUserPhotos(userId);
              const primaryPhoto = photosResult.success && photosResult.data
                ? photosResult.data.find((p: any) => p.is_primary) || photosResult.data[0]
                : null;

              const match = matchesResult.find((m: any) => m.match_user_id === userId);

              return {
                id: userId,
                name: profileResult.data.full_name || 'User',
                age,
                distance: profileResult.data.location || 'Location not set',
                likedTime: sentMeta.createdAt ? formatTimeAgo(sentMeta.createdAt) : undefined,
                compatibility: match ? Math.round(Number(match.final_match_score ?? 0)) : undefined,
                isSuperlikeSent: sentMeta.actionType === 'super_like',
                image: primaryPhoto?.photo_url
                  ? { uri: primaryPhoto.photo_url }
                  : require('@/assets/images/sydney.jpg'),
              };
            } catch (error) {
              console.error(`Error fetching profile for ${userId}:`, error);
              return null;
            }
          })
        );

        setLikesSentData(sentProfiles.filter((p) => p !== null) as LikeProfile[]);
      } catch (error) {
        console.error('Error refreshing likes sent data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchLatestSentLikes();
  }, [selectedTab]);

  return (
    <LinearGradient
      colors={['#1a0d2e', '#2d1b4e', '#4a2c5a']}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={styles.gradientContainer}>
      <View style={styles.starsContainer}>
        {stars.map((star) => (
          <View
            key={star.id}
            style={[
              styles.star,
              {
                left: `${star.x}%`,
                top: `${star.y}%`,
                width: star.size,
                height: star.size,
                opacity: star.opacity,
              },
            ]}
          />
        ))}
      </View>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}>
        <View style={styles.container}>
        {/* Title Section */}
        <View style={styles.titleSection}>
          <Text style={styles.title}>Likes You</Text>
        </View>

        {/* Filter/Tab Navigation Section - Pill Style */}
        <View style={styles.filterSection}>
          <View style={styles.pillContainer}>
            <TouchableOpacity
              style={[
                styles.pillButton,
                selectedTab === 'likes' && styles.pillButtonActive,
              ]}
              onPress={() => setSelectedTab('likes')}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.pillText,
                  selectedTab === 'likes' && styles.pillTextActive,
                ]}>
                Likes
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.pillButton,
                selectedTab === 'superlikes' && styles.pillButtonActive,
              ]}
              onPress={() => setSelectedTab('superlikes')}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.pillText,
                  selectedTab === 'superlikes' && styles.pillTextActive,
                ]}>
                Superlikes
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.pillButton,
                selectedTab === 'sent' && styles.pillButtonActive,
              ]}
              onPress={() => setSelectedTab('sent')}
              activeOpacity={0.7}>
              <Text
                style={[
                  styles.pillText,
                  selectedTab === 'sent' && styles.pillTextActive,
                ]}>
                Likes sent
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Content based on selected tab */}
        {selectedTab === 'likes' && (
          <>
            {/* Likes Grid */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#A855F7" />
              </View>
            ) : likesData.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No likes yet</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {likesData.map((like) => (
                  <TouchableOpacity
                    key={like.id}
                    style={styles.card}
                    onPress={() => {
                      router.push({
                        pathname: '/profile-details',
                        params: { userId: like.id },
                      });
                    }}
                    activeOpacity={0.9}
                  >
                    <View style={styles.imageContainer}>
                      <Image
                        source={like.image}
                        style={styles.profileImage}
                        contentFit="cover"
                        transition={500}
                      />
                      {like.compatibility !== undefined && (
                        <View style={styles.compatibilityBadge}>
                          <Text style={styles.compatibilityText}>{like.compatibility}%</Text>
                        </View>
                      )}
                      <View style={styles.overlay}>
                        <View style={styles.infoSection}>
                          <Text style={styles.nameText}>
                            {like.name}{like.age ? `, ${like.age}` : ''}
                          </Text>
                          {like.distance && (
                            <View style={styles.locationRow}>
                              <MaterialIcons name="location-on" size={14} color="#FFFFFF" />
                              <Text style={styles.locationText}>{like.distance}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        {selectedTab === 'superlikes' && (
          <>
            {/* Superlikes Received Grid */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#A855F7" />
              </View>
            ) : superlikesData.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No superlikes yet</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {superlikesData.map((like) => (
                  <TouchableOpacity
                    key={like.id}
                    style={styles.card}
                    onPress={() => {
                      router.push({
                        pathname: '/profile-details',
                        params: { userId: like.id },
                      });
                    }}
                    activeOpacity={0.9}
                  >
                    <View style={styles.imageContainer}>
                      <Image
                        source={like.image}
                        style={styles.profileImage}
                        contentFit="cover"
                        transition={500}
                      />
                      {like.compatibility !== undefined && (
                        <View style={styles.compatibilityBadge}>
                          <Text style={styles.compatibilityText}>{like.compatibility}%</Text>
                        </View>
                      )}
                      <View style={styles.overlay}>
                        <View style={styles.superlikeBadge}>
                          <MaterialIcons name="stars" size={12} color="#FFE08A" />
                          <Text style={styles.superlikeBadgeText}>Superliked you</Text>
                        </View>
                        <View style={styles.infoSection}>
                          <Text style={styles.nameText}>
                            {like.name}{like.age ? `, ${like.age}` : ''}
                          </Text>
                          {like.distance && (
                            <View style={styles.locationRow}>
                              <MaterialIcons name="location-on" size={14} color="#FFFFFF" />
                              <Text style={styles.locationText}>{like.distance}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        {selectedTab === 'sent' && (
          <>
            {/* Likes Sent Grid */}
            {loading ? (
              <View style={styles.loadingContainer}>
                <ActivityIndicator size="large" color="#A855F7" />
              </View>
            ) : likesSentData.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Text style={styles.emptyText}>No likes sent yet</Text>
              </View>
            ) : (
              <View style={styles.grid}>
                {likesSentData.map((like) => (
                  <TouchableOpacity
                    key={like.id}
                    style={styles.card}
                    onPress={() => {
                      router.push({
                        pathname: '/profile-details',
                        params: { userId: like.id },
                      });
                    }}
                    activeOpacity={0.9}
                  >
                    <View style={styles.imageContainer}>
                      <Image
                        source={like.image}
                        style={styles.profileImage}
                        contentFit="cover"
                        transition={500}
                      />
                      {like.compatibility !== undefined && (
                        <View style={styles.compatibilityBadge}>
                          <Text style={styles.compatibilityText}>{like.compatibility}%</Text>
                        </View>
                      )}
                      <View style={styles.overlay}>
                        {like.isSuperlikeSent && (
                          <View style={styles.sentSuperlikeBadge}>
                            <Ionicons name="paper-plane" size={14} color="#FFD700" style={styles.sentSuperlikeIcon} />
                          </View>
                        )}
                        <View style={styles.infoSection}>
                          <Text style={styles.nameText}>
                            {like.name}{like.age ? `, ${like.age}` : ''}
                          </Text>
                          {like.distance && (
                            <View style={styles.locationRow}>
                              <MaterialIcons name="location-on" size={14} color="#FFFFFF" />
                              <Text style={styles.locationText}>{like.distance}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        )}

        </View>
      </ScrollView>
      
      {/* Floating Chatbot Icon */}
      <TouchableOpacity
        onPress={() => router.push('/chatbot')}
        activeOpacity={0.8}
        style={styles.chatbotFab}
      >
        <LottieView
          source={require('@/assets/images/Robot says hello.json')}
          autoPlay
          loop
          style={styles.chatbotLottie}
        />
      </TouchableOpacity>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  starsContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 0,
  },
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
    borderRadius: 50,
  },
  scrollView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    paddingTop: 20,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 20,
  },
  // Title Section Styles
  titleSection: {
    marginBottom: 15,
    marginTop: 5,
  },
  title: {
    fontSize: 28,
    paddingTop: 30,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 1,
  },
  // Filter/Tab Navigation Section Styles - Pill Style
  filterSection: {
    marginBottom: 20,
    marginLeft: -16,
    marginRight: -16,
    paddingHorizontal: 16,
  },
  pillContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 25,
    padding: 4,
    gap: 4,
  },
  pillButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  pillButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  pillText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  pillTextActive: {
    color: '#7C3AED',
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  card: {
    width: '50%',
    borderRadius: 16,
    overflow: 'hidden',
    marginLeft: -5,
    marginRight: -5,
    backgroundColor: 'transparent',
    marginBottom: 1,
  },
  imageContainer: {
    width: '100%',
    height: 240,
    position: 'relative',
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  overlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingTop: 8,
    paddingBottom: 12,
    paddingHorizontal: 12,
  },
  compatibilityBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#4A148C',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1,
  },
  superlikeBadge: {
    position: 'absolute',
    bottom: '100%',
    marginBottom: 20,
    marginLeft: -5,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(76, 29, 149, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(255, 224, 138, 0.55)',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    zIndex: 2,
  },
  superlikeBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  sentSuperlikeBadge: {
    position: 'absolute',
    bottom: '100%',
    marginBottom: 15,
    left: 10,
    width: 34,
    height: 34,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    borderWidth: 1.5,
    borderColor: '#FFD700',
    borderRadius: 17,
    zIndex: 2,
  },
  sentSuperlikeIcon: {
    marginLeft: 1,
  },
  compatibilityText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },
  infoSection: {
    gap: 4,
  },
  nameText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  locationText: {
    fontSize: 12,
    color: '#FFFFFF'
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 16,
    color: '#FFFFFF',
    opacity: 0.7,
  },
  chatbotFab: {
    position: 'absolute',
    right: -20,
    bottom: 80,
    zIndex: 100,
  },
  chatbotLottie: {
    width: 150,
    height: 150,
  },
});