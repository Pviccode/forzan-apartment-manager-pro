import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import Button from "../components/ui/Button";
import Input from "../components/ui/Input";
import Footer from "../components/layout/Footer";
import { assets } from "../assets/assets";

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please enter your email and password');
      return;
    }

    setLoading(true);
    setError('');

    const result = await login(email, password);

    if (!result.success) {
      setError(result.error || 'Invalid credentials. Please try again.');
      setLoading(false);
      return;
    }

    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-4">
      <div 
        className="bg-bg-card border border-line rounded-xl p-10 w-full 
        max-w-sm shadow-lg flex flex-col items-center gap-6"
      >
        {/* Company Logo Brand */}
        <div className="text-center">
          <img
            src={assets.logo}
            alt="Forzan Logo"
            className="w-16 h-16 object-contain mx-auto mb-3"
            onError={e => { e.target.style.display = 'none' }}
          />
          <h1 className="font-heading text-3xl font-bold text-primary tracking-tight">
            Forzan
          </h1>
          <p className="text-sm text-ink-muted mt-1">Apartment Manager</p>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
          <Input 
            label='Email'
            type='email'
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="your@email.com"
            autoComplete="email"
          />

          <Input
            label="Password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            autoComplete="current-password"
          />

          {/* Error message */}
          {error && (
            <p className="text-xs text-danger text-center animate-fade-in">
              {error}
            </p>
          )}

          <Button
            type="submit"
            variant="primary"
            className="w-full mt-2"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Signing in...
              </span>
            ) : (
              <>
                <Lock size={15} />
                Sign in
              </>
            )}
          </Button>
        </form>

        <Footer variant="login" />
      </div>
    </div>
  )
}

export default LoginPage;