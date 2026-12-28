import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  auth,
  GoogleAuthProvider, signInWithPopup, signOut,
  signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile,
  sendPasswordResetEmail
} from '../firebase';
import { User as FirebaseUser } from 'firebase/auth';
import {
  UserProfile, UserRole, subscribeToProfile, createProfile, stampLastLogin, updateUserPeriod as updateUserPeriodService,
} from '../services/authService';
import { withClaimRole } from '../utils/effectiveProfile';
import { subscribeToOwnVip } from '../services/vipService';
import { isVipActive } from '../utils/vip';

export type { UserRole, UserProfile };

interface AuthContextType {
  currentUser: FirebaseUser | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  // VIP (item 6.26): só para mostrar/esconder na tela. Quem decide de verdade é /api/chat.
  isVip: boolean;
  vipUntil: Date | null;
  isLoadingAuth: boolean;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, pass: string, periodId?: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateUserPeriod: (periodId: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [vipUntil, setVipUntil] = useState<Date | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);

  useEffect(() => {
    let unsubscribeProfile: (() => void) | null = null;
    let unsubscribeVip: (() => void) | null = null;

    const unsubscribeAuth = auth.onAuthStateChanged(async (user) => {
      unsubscribeProfile?.();
      unsubscribeProfile = null;
      unsubscribeVip?.();
      unsubscribeVip = null;
      setVipUntil(null);

      setCurrentUser(user);

      if (user) {
        // Autoridade de admin vem do Custom Claim no ID token, não do campo users/{uid}.role
        // (decorativo — ver D5 / scripts/set-admin-claim.mjs). Claims só refletem depois de
        // um novo login, então isso é lido uma vez por sessão, não em tempo real.
        const tokenResult = await user.getIdTokenResult();
        const isAdminClaim = tokenResult.claims.admin === true;
        setIsAdmin(isAdminClaim);

        let hasStampedLoginThisSession = false;

        // Não entra no isLoadingAuth: a tela de login e o resto do app não esperam por isto.
        unsubscribeVip = subscribeToOwnVip(user.uid, (status) => setVipUntil(status?.validUntil ?? null));

        unsubscribeProfile = subscribeToProfile(user.uid, (profile) => {
          if (profile) {
            setUserProfile(withClaimRole(profile, isAdminClaim));
          } else {
            const newProfile: UserProfile = {
              uid: user.uid,
              displayName: user.displayName,
              email: user.email,
              photoURL: user.photoURL,
              role: 'student',
              createdAt: new Date().toISOString(),
              lastLogin: new Date().toISOString()
            };
            createProfile(newProfile);
            setUserProfile(withClaimRole(newProfile, isAdminClaim));
          }
          setIsLoadingAuth(false);

          // Grava lastLogin só depois de confirmar (ou criar) o perfil, e só uma vez por
          // sessão — senão a própria escrita realimenta este listener ao vivo.
          if (!hasStampedLoginThisSession && profile) {
            hasStampedLoginThisSession = true;
            stampLastLogin(user.uid);
          }
        }, (error) => {
          // Nunca deixar isLoadingAuth travado por um erro de permissão (ex: firestore.rules
          // ainda não publicado) — mesma lição do incidente de isLoading da Etapa 2, agora do
          // lado do perfil autenticado em vez da leitura anônima de periods/disciplines.
          console.error('Falha ao carregar o perfil do usuário:', error);
          setIsLoadingAuth(false);
        });
      } else {
        setUserProfile(null);
        setIsAdmin(false);
        setIsLoadingAuth(false);
      }
    });

    return () => {
      unsubscribeProfile?.();
      unsubscribeVip?.();
      unsubscribeAuth();
    };
  }, []);

  const loginWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const loginWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const registerWithEmail = async (name: string, email: string, pass: string, periodId?: string) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, pass);
    if (userCredential.user) {
      await updateProfile(userCredential.user, { displayName: name });

      const newProfile: UserProfile = {
        uid: userCredential.user.uid,
        displayName: name,
        email: email,
        photoURL: null,
        role: 'student',
        // O Firestore recusa campo undefined: sem período (porta VIP), o campo nem existe.
        ...(periodId ? { periodId } : {}),
        createdAt: new Date().toISOString(),
        lastLogin: new Date().toISOString()
      };

      await createProfile(newProfile);
      // updateProfile já atualizou auth.currentUser no lugar; usar o objeto real em vez de
      // espalhar userCredential.user, que descartaria os métodos do protótipo (getIdToken etc.)
      setCurrentUser(auth.currentUser);
      setUserProfile(newProfile);
    }
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const updateUserPeriod = async (periodId: string) => {
    if (currentUser) {
      await updateUserPeriodService(currentUser.uid, periodId);
      setUserProfile(prev => prev ? { ...prev, periodId } : null);
    }
  };

  const logout = async () => {
    await signOut(auth);
  };

  const isVip = isVipActive({ validUntil: vipUntil }, new Date());

  return (
    <AuthContext.Provider value={{ currentUser, userProfile, isAdmin, isVip, vipUntil, isLoadingAuth, loginWithGoogle, loginWithEmail, registerWithEmail, resetPassword, updateUserPeriod, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
};
