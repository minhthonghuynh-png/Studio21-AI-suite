import React, { useState } from 'react';
import { SpinnerIcon } from '../components/icons';

interface LoginPageProps {
  onLogin: (password: string) => void;
  error: string | null;
  isLoading: boolean;
}

export const LoginPage: React.FC<LoginPageProps> = ({ onLogin, error, isLoading }) => {
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoading) {
      onLogin(password);
    }
  };

  return (
    <div className="min-h-screen bg-[#344E41] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-sm text-center">
        <div className="flex items-center justify-center gap-3">
          <img src="https://www.dropbox.com/scl/fi/d4m0bz6chmvh2ooupyi1d/logo2-01.png?rlkey=3480o17sdyyczniuyspv0ny97&raw=1" alt="Studio21 Logo" className="w-[72px] h-[72px]" />
          <h1 className="text-4xl sm:text-5xl font-bold text-brand-dark font-display tracking-tight">
            Studio21
          </h1>
        </div>
        <p className="mt-3 text-lg text-white/80">
          AI Design Assistant
        </p>

        <form onSubmit={handleSubmit} className="mt-10">
          <div className="flex flex-col gap-4">
            <label htmlFor="password" className="sr-only">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full bg-black/20 border-2 border-white/10 rounded-lg p-3 text-center focus:ring-2 focus:ring-brand-primary focus:border-brand-primary transition-colors duration-300"
              disabled={isLoading}
              required
              aria-describedby={error ? "password-error" : undefined}
            />
            <button
              type="submit"
              disabled={isLoading || !password}
              className="flex items-center justify-center gap-2 w-full px-4 py-3 bg-brand-primary text-white font-semibold rounded-lg shadow-md hover:bg-brand-secondary focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#344E41] focus:ring-brand-secondary transition-all duration-300 disabled:bg-black/20 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <SpinnerIcon className="w-5 h-5" />
                  <span>Logging in...</span>
                </>
              ) : (
                <span>Log In</span>
              )}
            </button>
          </div>
          {error && (
            <p id="password-error" className="mt-4 text-sm text-red-400">{error}</p>
          )}
        </form>
      </div>
    </div>
  );
};
