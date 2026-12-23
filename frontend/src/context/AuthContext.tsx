import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  clearAuthSession,
  getAuthToken,
  getStoredUser,
  setAuthSession,
  UNAUTHORIZED_EVENT,
  type RecruiterUser,
} from '../services/api'
import {
  fetchCurrentRecruiter,
  loginCandidate,
  loginRecruiter,
  logoutRecruiter,
  registerCandidate,
  registerRecruiter,
} from '../services/authApi'

interface AuthContextValue {
  user: RecruiterUser | null
  isAuthenticated: boolean
  isInitializing: boolean
  login: (email: string, password: string) => Promise<void>
  register: (fullName: string, email: string, password: string) => Promise<void>
  candidateLogin: (email: string, password: string) => Promise<void>
  candidateRegister: (
    fullName: string,
    email: string,
    password: string,
  ) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<RecruiterUser | null>(() => getStoredUser())
  const [isInitializing, setIsInitializing] = useState<boolean>(() =>
    Boolean(getAuthToken()),
  )

  useEffect(() => {
    const token = getAuthToken()
    if (!token) {
      setIsInitializing(false)
      return
    }

    let cancelled = false
    fetchCurrentRecruiter()
      .then((me) => {
        if (!cancelled) {
          setAuthSession(token, me)
          setUser(me)
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthSession()
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsInitializing(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    function handleUnauthorized() {
      clearAuthSession()
      setUser(null)
    }
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    }
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await loginRecruiter(email, password)
    setAuthSession(res.access_token, res.user)
    setUser(res.user)
  }, [])

  const register = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await registerRecruiter(fullName, email, password)
      setAuthSession(res.access_token, res.user)
      setUser(res.user)
    },
    [],
  )

  const candidateLogin = useCallback(async (email: string, password: string) => {
    const res = await loginCandidate(email, password)
    setAuthSession(res.access_token, res.user)
    setUser(res.user)
  }, [])

  const candidateRegister = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await registerCandidate(fullName, email, password)
      setAuthSession(res.access_token, res.user)
      setUser(res.user)
    },
    [],
  )

  const logout = useCallback(async () => {
    await logoutRecruiter()
    clearAuthSession()
    setUser(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isInitializing,
      login,
      register,
      candidateLogin,
      candidateRegister,
      logout,
    }),
    [
      user,
      isInitializing,
      login,
      register,
      candidateLogin,
      candidateRegister,
      logout,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.')
  }
  return ctx
}
