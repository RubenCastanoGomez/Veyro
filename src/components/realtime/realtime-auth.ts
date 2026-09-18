type RealtimeAuthClient = {
  auth: {
    getSession: () => Promise<{
      data: { session: { access_token: string } | null };
      error: unknown;
    }>;
  };
  realtime: {
    setAuth: (token: string) => Promise<void>;
  };
};

export async function syncRealtimeAuth(client: RealtimeAuthClient) {
  const { data, error } = await client.auth.getSession();

  if (error || !data.session?.access_token) {
    return false;
  }

  await client.realtime.setAuth(data.session.access_token);
  return true;
}
