import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  Save,
  Shield,
  UserPlus,
  X,
} from 'lucide-react';
import { authApi, settingsApi, ApiError } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import {
  Badge,
  Button,
  Card,
  Input,
  PageLoader,
  Select,
} from '../components/ui';
import {
  ActivityLevel,
  DietaryPreference,
  User,
} from '../types';

export function SettingsPage() {
  const { user, refreshMe } = useAuth();
  const { showToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingTargets, setSavingTargets] = useState(false);

  // Profile fields
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [currentWeightKg, setCurrentWeightKg] = useState('');
  const [goalWeightKg, setGoalWeightKg] = useState('');
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>('moderate');
  const [dietaryPref, setDietaryPref] =
    useState<DietaryPreference>('vegetarian');
  const [exclusions, setExclusions] = useState<string[]>([]);
  const [newExclusion, setNewExclusion] = useState('');

  // Target fields
  const [calorieTarget, setCalorieTarget] = useState('1900');
  const [proteinTarget, setProteinTarget] = useState('95');
  const [carbsTarget, setCarbsTarget] = useState('220');
  const [fatTarget, setFatTarget] = useState('60');
  const [fibreTarget, setFibreTarget] = useState('32');
  const [waterTarget, setWaterTarget] = useState('2500');
  const [stepTarget, setStepTarget] = useState('8000');
  const [weightUnit, setWeightUnit] = useState<'kg' | 'lb'>('kg');
  const [measureUnit, setMeasureUnit] = useState<'cm' | 'in'>('cm');
  const [volumeUnit, setVolumeUnit] = useState<'ml' | 'oz'>('ml');

  // Password change
  const [curPassword, setCurPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Owner access controls
  const [allowPublicReg, setAllowPublicReg] = useState(false);
  const [managedUsers, setManagedUsers] = useState<User[]>([]);
  const [memberName, setMemberName] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  const [memberPassword, setMemberPassword] = useState('');

  const loadSettings = useCallback(async () => {
    try {
      const res = await settingsApi.get();
      setName(res.user.name);
      setAge(res.profile.age !== null ? String(res.profile.age) : '');
      setHeightCm(
        res.profile.height_cm !== null ? String(res.profile.height_cm) : ''
      );
      setCurrentWeightKg(
        res.profile.current_weight_kg !== null
          ? String(res.profile.current_weight_kg)
          : ''
      );
      setGoalWeightKg(
        res.profile.goal_weight_kg !== null
          ? String(res.profile.goal_weight_kg)
          : ''
      );
      setActivityLevel(res.profile.activity_level);
      setDietaryPref(res.profile.dietary_preference);
      setExclusions(res.profile.food_exclusions || []);

      setCalorieTarget(String(res.settings.calorie_target));
      setProteinTarget(String(res.settings.protein_target_g));
      setCarbsTarget(String(res.settings.carbs_target_g));
      setFatTarget(String(res.settings.fat_target_g));
      setFibreTarget(String(res.settings.fibre_target_g));
      setWaterTarget(String(res.settings.water_target_ml));
      setStepTarget(String(res.settings.step_target));
      setWeightUnit(res.settings.weight_unit);
      setMeasureUnit(res.settings.measurement_unit);
      setVolumeUnit(res.settings.volume_unit);

      if (res.accessSettings) {
        setAllowPublicReg(res.accessSettings.allow_public_registration);
      }
      if (res.managedUsers) {
        setManagedUsers(res.managedUsers);
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to load settings',
        'error'
      );
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await settingsApi.updateProfile({
        name,
        age: age ? Number(age) : null,
        height_cm: heightCm ? Number(heightCm) : null,
        current_weight_kg: currentWeightKg ? Number(currentWeightKg) : null,
        goal_weight_kg: goalWeightKg ? Number(goalWeightKg) : null,
        activity_level: activityLevel,
        dietary_preference: dietaryPref,
        food_exclusions: exclusions,
      });
      await refreshMe();
      showToast('Profile & dietary preferences saved.');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save profile',
        'error'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveTargets = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTargets(true);
    try {
      await settingsApi.updateTargets({
        calorie_target: Number(calorieTarget),
        protein_target_g: Number(proteinTarget),
        carbs_target_g: Number(carbsTarget),
        fat_target_g: Number(fatTarget),
        fibre_target_g: Number(fibreTarget),
        water_target_ml: Number(waterTarget),
        step_target: Number(stepTarget),
        weight_unit: weightUnit,
        measurement_unit: measureUnit,
        volume_unit: volumeUnit,
      });
      await refreshMe();
      showToast('Daily nutrition and wellness targets saved.');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to save targets',
        'error'
      );
    } finally {
      setSavingTargets(false);
    }
  };

  const handleAddExclusion = () => {
    const clean = newExclusion.trim();
    if (!clean) return;
    if (!exclusions.some((e) => e.toLowerCase() === clean.toLowerCase())) {
      setExclusions((prev) => [...prev, clean]);
    }
    setNewExclusion('');
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await authApi.changePassword({
        current_password: curPassword,
        new_password: newPassword,
      });
      showToast('Password updated.');
      setCurPassword('');
      setNewPassword('');
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to update password',
        'error'
      );
    }
  };

  const handleTogglePublicRegistration = async () => {
    try {
      const res = await settingsApi.updateAccess(!allowPublicReg);
      setAllowPublicReg(res.allow_public_registration);
      showToast(
        res.allow_public_registration
          ? 'Public registration enabled.'
          : 'Public registration disabled.'
      );
    } catch {
      showToast('Failed to update registration setting', 'error');
    }
  };

  const handleCreateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await settingsApi.createMember({
        name: memberName,
        email: memberEmail,
        password: memberPassword,
        role: 'member',
      });
      setManagedUsers((prev) => [...prev, res.user]);
      setMemberName('');
      setMemberEmail('');
      setMemberPassword('');
      showToast(`Created private account for ${res.user.email}.`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to create member',
        'error'
      );
    }
  };

  const handleToggleUserStatus = async (target: User) => {
    try {
      const res = await settingsApi.updateMemberStatus(
        target.id,
        !target.is_active
      );
      setManagedUsers((prev) =>
        prev.map((u) => (u.id === target.id ? res.user : u))
      );
      showToast(
        `${res.user.name} is now ${res.user.is_active ? 'active' : 'disabled'}.`
      );
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to update user',
        'error'
      );
    }
  };

  if (loading) {
    return <PageLoader label="Loading Settings..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#291A21]">
          Settings & Personalisation
        </h1>
        <p className="text-sm text-[#7D5E6D]">
          Customize your profile, dietary preferences, food exclusions, daily
          targets, and privacy controls.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Profile & Dietary Preferences */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21] mb-4">
            Profile & Dietary Preferences
          </h2>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input
                label="Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
              <Input
                label="Age"
                type="number"
                min="13"
                max="120"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
              <Input
                label="Height (cm)"
                type="number"
                step="0.5"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
              />
              <Input
                label="Current Weight (kg)"
                type="number"
                step="0.1"
                value={currentWeightKg}
                onChange={(e) => setCurrentWeightKg(e.target.value)}
              />
              <Input
                label="Goal Weight (kg)"
                type="number"
                step="0.1"
                value={goalWeightKg}
                onChange={(e) => setGoalWeightKg(e.target.value)}
              />
              <Select
                label="Activity Level"
                value={activityLevel}
                onChange={(e) =>
                  setActivityLevel(e.target.value as ActivityLevel)
                }
              >
                <option value="sedentary">Sedentary</option>
                <option value="light">Lightly Active</option>
                <option value="moderate">Moderately Active</option>
                <option value="active">Active</option>
                <option value="very_active">Very Active</option>
              </Select>
            </div>

            <Select
              label="Dietary Preference"
              value={dietaryPref}
              onChange={(e) =>
                setDietaryPref(e.target.value as DietaryPreference)
              }
            >
              <option value="vegetarian">Vegetarian (Indian Veg + Dairy)</option>
              <option value="vegan">Vegan (Plant-based only)</option>
              <option value="jain_vegetarian">Jain Vegetarian</option>
              <option value="eggetarian">Eggetarian</option>
              <option value="custom">Custom</option>
            </Select>

            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
                Food Exclusions (Respected by Meal Swaps)
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newExclusion}
                  onChange={(e) => setNewExclusion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddExclusion();
                    }
                  }}
                  placeholder="e.g. soya, mushroom, peanuts"
                  className="flex-1 rounded-xl border border-[#E9D2DB] bg-white px-3 py-2 text-sm"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={handleAddExclusion}
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
              {exclusions.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {exclusions.map((ex) => (
                    <span
                      key={ex}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#F9EDF1] px-3 py-1 text-xs font-medium text-[#49343E]"
                    >
                      {ex}
                      <button
                        type="button"
                        onClick={() =>
                          setExclusions((prev) => prev.filter((x) => x !== ex))
                        }
                        className="hover:text-red-600 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <Button type="submit" loading={savingProfile}>
              <Save className="h-4 w-4" />
              Save Profile & Preferences
            </Button>
          </form>
        </Card>

        {/* Nutrition & Activity Targets */}
        <Card>
          <h2 className="text-base font-semibold text-[#291A21] mb-4">
            Personal Targets & Units
          </h2>
          <form onSubmit={handleSaveTargets} className="space-y-4">
            {Number(calorieTarget) > 0 && Number(calorieTarget) < 1200 && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>
                  Calorie targets below 1,200 kcal are generally too low for
                  sustainable nourishment. MyFit never prescribes aggressive
                  deficits.
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <Input
                label="Daily Calories (kcal)"
                type="number"
                min="800"
                max="8000"
                value={calorieTarget}
                onChange={(e) => setCalorieTarget(e.target.value)}
                required
              />
              <Input
                label="Protein Target (g)"
                type="number"
                min="20"
                max="400"
                value={proteinTarget}
                onChange={(e) => setProteinTarget(e.target.value)}
                required
              />
              <Input
                label="Carbs Target (g)"
                type="number"
                min="20"
                max="800"
                value={carbsTarget}
                onChange={(e) => setCarbsTarget(e.target.value)}
                required
              />
              <Input
                label="Fat Target (g)"
                type="number"
                min="10"
                max="300"
                value={fatTarget}
                onChange={(e) => setFatTarget(e.target.value)}
                required
              />
              <Input
                label="Fibre Target (g)"
                type="number"
                min="5"
                max="150"
                value={fibreTarget}
                onChange={(e) => setFibreTarget(e.target.value)}
                required
              />
              <Input
                label="Water Target (ml)"
                type="number"
                min="500"
                max="10000"
                value={waterTarget}
                onChange={(e) => setWaterTarget(e.target.value)}
                required
              />
              <Input
                label="Daily Step Target"
                type="number"
                min="500"
                max="100000"
                value={stepTarget}
                onChange={(e) => setStepTarget(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-2">
              <Select
                label="Weight Unit"
                value={weightUnit}
                onChange={(e) => setWeightUnit(e.target.value as 'kg' | 'lb')}
              >
                <option value="kg">Kilograms (kg)</option>
                <option value="lb">Pounds (lb)</option>
              </Select>
              <Select
                label="Body Unit"
                value={measureUnit}
                onChange={(e) => setMeasureUnit(e.target.value as 'cm' | 'in')}
              >
                <option value="cm">Centimeters (cm)</option>
                <option value="in">Inches (in)</option>
              </Select>
              <Select
                label="Water Unit"
                value={volumeUnit}
                onChange={(e) => setVolumeUnit(e.target.value as 'ml' | 'oz')}
              >
                <option value="ml">Milliliters (ml)</option>
                <option value="oz">Ounces (oz)</option>
              </Select>
            </div>

            <Button type="submit" loading={savingTargets}>
              <Save className="h-4 w-4" />
              Save Targets & Units
            </Button>
          </form>
        </Card>
      </div>

      {/* Security & Access Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <h2 className="text-base font-semibold text-[#291A21] mb-4">
            Account Security
          </h2>
          <form onSubmit={handleChangePassword} className="space-y-3.5">
            <Input
              label="Current Password"
              type="password"
              value={curPassword}
              onChange={(e) => setCurPassword(e.target.value)}
              required
            />
            <Input
              label="New Password (min 8 chars)"
              type="password"
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Button type="submit" variant="secondary">
              Update Password
            </Button>
          </form>
        </Card>

        {user?.role === 'owner' && (
          <Card className="space-y-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[#BE4B76]" />
                <h2 className="text-base font-semibold text-[#291A21]">
                  Owner Privacy & Multi-User Controls
                </h2>
              </div>
              <Badge tone={allowPublicReg ? 'amber' : 'sage'}>
                {allowPublicReg
                  ? 'Public Signup Open'
                  : 'Private (Invite Only)'}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-[#EEDCE3] bg-[#FFF9FB] p-3.5">
              <div>
                <p className="text-sm font-medium text-[#291A21]">
                  Allow Public Registration
                </p>
                <p className="text-xs text-[#7D5E6D]">
                  Keep disabled unless you want anyone with the URL to register.
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={handleTogglePublicRegistration}
              >
                {allowPublicReg ? 'Disable' : 'Enable'}
              </Button>
            </div>

            <form
              onSubmit={handleCreateMember}
              className="space-y-3 border-t border-[#F5E8ED] pt-4"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-[#6E5260] flex items-center gap-1.5">
                <UserPlus className="h-3.5 w-3.5" />
                Add Isolated Private Member Account
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  placeholder="Name"
                  value={memberName}
                  onChange={(e) => setMemberName(e.target.value)}
                  required
                />
                <Input
                  type="email"
                  placeholder="Email"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  required
                />
                <Input
                  type="password"
                  minLength={8}
                  placeholder="Password (8+)"
                  value={memberPassword}
                  onChange={(e) => setMemberPassword(e.target.value)}
                  required
                />
              </div>
              <Button type="submit" size="sm" variant="secondary">
                Create Member Account
              </Button>
            </form>

            {managedUsers.length > 0 && (
              <div className="border-t border-[#F5E8ED] pt-3 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#6E5260]">
                  Users ({managedUsers.length})
                </p>
                {managedUsers.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between text-xs py-1.5"
                  >
                    <div>
                      <span className="font-semibold text-[#291A21]">
                        {u.name}
                      </span>{' '}
                      <span className="text-[#7D5E6D]">({u.email})</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge tone="neutral">{u.role}</Badge>
                      {u.id !== user.id && (
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(u)}
                          className="text-[#BE4B76] font-medium hover:underline cursor-pointer"
                        >
                          {u.is_active ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
