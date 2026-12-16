import React, { useState } from 'react';
import { Leaf, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { Button, Card, Input } from '../components/ui';
import { ApiError } from '../services/api';

export function LoginPage() {
  const { setupStatus, login, setupOwner, register } = useAuth();
  const { showToast } = useToast();

  const needsSetup = setupStatus?.needsInitialSetup ?? false;
  const allowRegister = setupStatus?.publicRegistrationEnabled ?? false;

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeMode = needsSetup ? 'setup' : mode;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (activeMode === 'setup') {
        await setupOwner(name, email, password);
        showToast('Owner account created. Welcome to MyFit!');
      } else if (activeMode === 'register') {
        await register(name, email, password);
        showToast('Account created successfully.');
      } else {
        await login(email, password);
        showToast('Signed in to MyFit.');
      }
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : 'Unable to authenticate';
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FDF6F8] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#BE4B76] text-white shadow-sm">
            <Leaf className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#291A21]">
            MyFit – Personal Wellness Tracker
          </h1>
          <p className="text-sm text-[#7D5E6D]">
            {activeMode === 'setup'
              ? 'Create your private owner account to initialize your wellness workspace.'
              : activeMode === 'register'
              ? 'Create a member account.'
              : 'Calm, private tracking for nutrition, meal planning, workouts, and habits.'}
          </p>
        </div>

        <Card className="p-6 sm:p-7">
          {activeMode === 'setup' && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-[#EBBDD0] bg-[#FDF0F5] p-3 text-xs text-[#7C2748]">
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                First-time setup: public registration stays closed by default once
                you create this owner account.
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {(activeMode === 'setup' || activeMode === 'register') && (
              <Input
                label="Full Name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dhanshree"
                required
              />
            )}

            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
            />

            <Input
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              minLength={8}
              required
            />

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {error}
              </div>
            )}

            <Button
              type="submit"
              loading={submitting}
              className="w-full"
              size="lg"
            >
              <Lock className="h-4 w-4" />
              {activeMode === 'setup'
                ? 'Create Owner Account'
                : activeMode === 'register'
                ? 'Create Account'
                : 'Sign In'}
            </Button>
          </form>

          {!needsSetup && allowRegister && (
            <div className="mt-5 border-t border-[#F5E8ED] pt-4 text-center text-sm text-[#6E5260]">
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={() => setMode('register')}
                  className="font-medium text-[#BE4B76] hover:underline cursor-pointer"
                >
                  Create a new account
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  className="font-medium text-[#BE4B76] hover:underline cursor-pointer"
                >
                  Already have an account? Sign in
                </button>
              )}
            </div>
          )}

          {!needsSetup && !allowRegister && (
            <p className="mt-5 border-t border-[#F5E8ED] pt-4 text-center text-xs text-[#967986]">
              Private workspace — public sign-up is disabled by the owner.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
