import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  signInAnonymously, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut,
  User,
  onAuthStateChanged
} from 'firebase/auth';
import { auth, db } from '../config/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';

export type ProfileType = 'client' | 'intern' | 'supervisor';

interface UserProfile {
  uid: string;
  email?: string;
  name?: string;
  profile: ProfileType;
  createdAt: Date;
}

interface AuthContextType {
  user: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  loginAnonymous: (profile: ProfileType) => Promise<void>;
  loginWithEmail: (email: string, password: string, profile: ProfileType) => Promise<void>;
  signUp: (email: string, password: string, name: string, profile: ProfileType) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      
      if (currentUser) {
        try {
          const userDocRef = doc(db, 'users', currentUser.uid);
          const userDocSnap = await getDoc(userDocRef);
          
          if (userDocSnap.exists()) {
            setUserProfile(userDocSnap.data() as UserProfile);
          }
        } catch (error) {
          console.error('Error fetching user profile:', error);
        }
      } else {
        setUserProfile(null);
      }
      
      setLoading(false);
    });

    return unsubscribe;
  }, []);

  const loginAnonymous = async (profile: ProfileType) => {
    try {
      const result = await signInAnonymously(auth);
      const newProfile: UserProfile = {
        uid: result.user.uid,
        profile,
        createdAt: new Date(),
      };
      
      await setDoc(doc(db, 'users', result.user.uid), newProfile);
      setUserProfile(newProfile);
    } catch (error) {
      console.error('Error logging in anonymously:', error);
      throw error;
    }
  };

  const loginWithEmail = async (email: string, password: string, profile: ProfileType) => {
    try {
      const result = await signInWithEmailAndPassword(auth, email, password);
      const userDocRef = doc(db, 'users', result.user.uid);
      const userDocSnap = await getDoc(userDocRef);
      
      if (userDocSnap.exists()) {
        setUserProfile(userDocSnap.data() as UserProfile);
      }
    } catch (error) {
      console.error('Error logging in with email:', error);
      throw error;
    }
  };

  const signUp = async (email: string, password: string, name: string, profile: ProfileType) => {
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      const newProfile: UserProfile = {
        uid: result.user.uid,
        email,
        name,
        profile,
        createdAt: new Date(),
      };
      
      await setDoc(doc(db, 'users', result.user.uid), newProfile);
      setUserProfile(newProfile);
    } catch (error) {
      console.error('Error signing up:', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setUser(null);
      setUserProfile(null);
    } catch (error) {
      console.error('Error logging out:', error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, userProfile, loading, loginAnonymous, loginWithEmail, signUp, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
