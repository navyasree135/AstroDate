import { supabase } from './lib/supabase';

async function checkDb() {
  const { data: sessionData } = await supabase.auth.getSession();
  const currentUserId = sessionData?.session?.user?.id;
  console.log('Current User ID:', currentUserId);

  const { count: profileCount } = await supabase
    .from('user_profiles')
    .select('*', { count: 'exact', head: true });
  console.log('Total Profiles:', profileCount);

  if (currentUserId) {
    const { count: likedCount } = await supabase
      .from('user_likes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', currentUserId);
    console.log('Current User Acted Upon Count:', likedCount);
  }
}

checkDb();
