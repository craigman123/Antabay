export type AuthUser = {
  id: number;
  name: string;
  email: string | null;
  avatar?: string | null;
  created_at?: string | null;
};

export type SharedPageProps = {
  auth: {
    user: AuthUser | null;
  };
  areas?: MapArea[];
};

type MapArea = {
  name: string;
  lat: number;
  lng: number;
  rainfall: number;
  risk: 'low' | 'medium' | 'high';
};
