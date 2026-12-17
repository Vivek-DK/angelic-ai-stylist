import React, {
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

// Legacy stylesheet stays imported: its global h2/label/input rules still
// style other pages until the CSS cleanup phase.
import "./UserProfile.css";

import {
  toast
} from "react-toastify";

import {
  useNavigate
} from "react-router-dom";

import {
  FiCamera,
  FiLogOut,
  FiTrash2
} from "react-icons/fi";

import {
  UserContext
} from "../../context/UserContext";

import {
  Button,
  Card,
  Dialog,
  Input
} from "../ui";


// Storage keys and shape are unchanged:
//   userProfile  → JSON { name, email, phone, address, city, state, categories }
//   profileImage → data URL string
const PROFILE_KEY = "userProfile";

const IMAGE_KEY = "profileImage";

const PROFILE_FIELDS = ["name", "email", "phone", "address", "city", "state", "categories"];


const isQuotaError = (err) =>
  err?.name === "QuotaExceededError" ||
  err?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
  err?.code === 22 ||
  err?.code === 1014;


// Reads the saved profile safely; corrupt or unexpected data falls back to
// the defaults instead of crashing the page.
const readSavedProfile = () => {

  try {

    const raw = localStorage.getItem(PROFILE_KEY);

    if (!raw) return null;

    const parsed = JSON.parse(raw);

    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;

    return parsed;

  } catch (err) {

    console.error("Saved profile could not be read:", err);

    return null;
  }
};


const UserProfile = () => {

  const navigate = useNavigate();

  const { user, logout } = useContext(UserContext);

  const fileInputRef = useRef(null);

  const defaultProfile = {
    name: user?.name || "",
    email: user?.email || "",
    phone: "",
    address: "",
    city: "",
    state: "",
    categories: ""
  };

  const [profile, setProfile] = useState(defaultProfile);

  const [profileImage, setProfileImage] = useState(null);

  const [saving, setSaving] = useState(false);

  const [phoneError, setPhoneError] = useState("");

  const [logoutOpen, setLogoutOpen] = useState(false);


  // =====================================
  // LOAD SAVED DATA
  // =====================================

  useEffect(() => {

    const savedProfile = readSavedProfile();

    if (savedProfile) {

      // Same as before: saved values override the defaults key for key.
      // Missing fields fall back to "" so every input stays controlled.
      setProfile((current) => {

        const next = { ...current, ...savedProfile };

        PROFILE_FIELDS.forEach((key) => {
          if (next[key] === undefined || next[key] === null) next[key] = "";
        });

        return next;
      });
    }

    try {

      const savedImage = localStorage.getItem(IMAGE_KEY);

      if (savedImage) setProfileImage(savedImage);

    } catch (err) {

      console.error(err);
    }

  }, []);


  const handleChange = (e) => {

    setProfile({
      ...profile,
      [e.target.name]: e.target.value
    });
  };

  const handlePhoneChange = (e) => {

    // Digits only, at most 10 (unchanged rule).
    const digits = e.target.value.replace(/\D/g, "").slice(0, 10);

    setPhoneError("");

    setProfile({ ...profile, phone: digits });
  };


  // =====================================
  // SAVE PROFILE
  // =====================================

  const handleSave = (e) => {

    e.preventDefault();

    if (profile.phone && profile.phone.length !== 10) {

      setPhoneError("Phone number must be 10 digits.");

      toast.error("Phone number must be 10 digits.");

      return;
    }

    try {

      setSaving(true);

      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));

      toast.success("Profile updated successfully!");

    } catch (err) {

      console.error(err);

      toast.error(
        isQuotaError(err)
          ? "Browser storage is full. Remove your profile photo or clear some site data, then try again."
          : "Failed to save profile."
      );

    } finally {

      setSaving(false);
    }
  };


  // =====================================
  // PHOTO
  // =====================================

  const handlePhotoChange = (e) => {

    const file = e.target.files[0];

    // Reset so choosing the same file again still triggers onChange.
    e.target.value = "";

    if (!file) return;

    if (!file.type.startsWith("image/")) {

      toast.error("Please upload image only.");

      return;
    }

    const reader = new FileReader();

    reader.onloadend = () => {

      try {

        localStorage.setItem(IMAGE_KEY, reader.result);

        setProfileImage(reader.result);

        toast.success("Profile photo updated.");

      } catch (err) {

        console.error(err);

        toast.error(
          isQuotaError(err)
            ? "This photo is too large to store in your browser. Please choose a smaller image."
            : "Couldn't save the photo. Please try another image."
        );
      }
    };

    reader.onerror = () => toast.error("Couldn't read that image. Please try another.");

    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {

    setProfileImage(null);

    try {

      localStorage.removeItem(IMAGE_KEY);

    } catch (err) {

      console.error(err);
    }

    toast.info("Profile photo removed.");
  };


  // =====================================
  // LOGOUT (confirm → logout → toast → /login)
  // =====================================

  const handleLogout = () => {

    setLogoutOpen(false);

    logout();

    toast.info("Logged out successfully.");

    navigate("/login");
  };


  const initial = (profile.name || user?.email || "A").charAt(0).toUpperCase();


  return (

    // pb-32 keeps the last controls clear of the floating chat launcher.
    <section className="bg-background px-4 pt-10 pb-32 font-body text-primary md:px-8">

      <div className="mx-auto max-w-[960px]">

        <header>

          <p className="m-0 text-xs font-semibold tracking-[0.2em] text-secondary uppercase">
            Your account
          </p>

          <h1 className="mt-3 mb-0 font-editorial text-4xl leading-tight font-medium md:text-5xl">
            Profile Information
          </h1>

          <p className="mt-2 mb-0 text-sm text-secondary">
            Your details are saved in this browser.
          </p>

        </header>


        <div className="mt-8 grid gap-6 lg:grid-cols-[260px_1fr] lg:items-start">

          {/* ---------- Photo ---------- */}

          <Card padding="lg" className="flex flex-col items-center text-center">

            {profileImage ? (

              <img
                src={profileImage}
                alt="Your profile photo"
                className="size-32 rounded-pill object-cover"
              />

            ) : (

              <span
                aria-hidden="true"
                className="inline-flex size-32 items-center justify-center rounded-pill bg-accent font-editorial text-5xl text-on-accent"
              >
                {initial}
              </span>
            )}

            <p className="mt-4 mb-0 font-medium break-all">{profile.name || "Your name"}</p>

            <p className="mt-1 mb-0 text-sm text-secondary break-all">{user?.email}</p>

            <div className="mt-6 flex w-full flex-col gap-2">

              <Button
                variant="secondary"
                size="sm"
                fullWidth
                leadingIcon={<FiCamera />}
                onClick={() => fileInputRef.current?.click()}
              >
                {profileImage ? "Change Photo" : "Add Photo"}
              </Button>

              {profileImage && (
                <Button
                  variant="quiet"
                  size="sm"
                  fullWidth
                  leadingIcon={<FiTrash2 />}
                  onClick={handleRemovePhoto}
                >
                  Remove Photo
                </Button>
              )}

            </div>

            <input
              type="file"
              accept="image/*"
              hidden
              ref={fileInputRef}
              onChange={handlePhotoChange}
              data-testid="profile-photo-input"
            />

          </Card>


          {/* ---------- Details ---------- */}

          <Card padding="lg">

            <form onSubmit={handleSave} noValidate>

              <div className="grid gap-5 md:grid-cols-2">

                <Input
                  label="Full Name"
                  name="name"
                  value={profile.name}
                  onChange={handleChange}
                  autoComplete="name"
                />

                <Input
                  label="Email"
                  type="email"
                  value={user?.email || ""}
                  disabled
                  helperText="Linked to your account and can't be changed here."
                />

                <Input
                  label="Phone"
                  type="tel"
                  name="phone"
                  inputMode="numeric"
                  value={profile.phone}
                  onChange={handlePhoneChange}
                  placeholder="1234567890"
                  helperText="Optional. 10 digits."
                  error={phoneError}
                  autoComplete="tel"
                />

                <Input
                  label="Address"
                  name="address"
                  value={profile.address}
                  onChange={handleChange}
                  autoComplete="street-address"
                />

                <Input
                  label="City"
                  name="city"
                  value={profile.city}
                  onChange={handleChange}
                  autoComplete="address-level2"
                />

                <Input
                  label="State"
                  name="state"
                  value={profile.state}
                  onChange={handleChange}
                  autoComplete="address-level1"
                />

                <Input
                  label="Preferred Categories"
                  name="categories"
                  value={profile.categories}
                  onChange={handleChange}
                  placeholder="Casual, Formal..."
                  className="md:col-span-2"
                />

              </div>

              <div className="mt-8 flex justify-end">
                <Button type="submit" loading={saving}>
                  {saving ? "Saving..." : "Save Changes"}
                </Button>
              </div>

            </form>

          </Card>

        </div>


        {/* ---------- Danger zone ---------- */}

        <Card padding="lg" className="mt-6">

          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

            <div>
              <h2 className="m-0 font-editorial text-2xl leading-tight font-medium">
                Danger Zone
              </h2>
              <p className="mt-1 mb-0 text-sm text-secondary">
                Logging out will end your current session on this device.
              </p>
            </div>

            <Button
              variant="danger"
              leadingIcon={<FiLogOut />}
              onClick={() => setLogoutOpen(true)}
            >
              Logout
            </Button>

          </div>

        </Card>

      </div>


      <Dialog
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        title="Logout?"
        description="Your current session will end."
        actions={
          <>
            <Button variant="secondary" onClick={() => setLogoutOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleLogout}>
              Logout
            </Button>
          </>
        }
      />

    </section>
  );
};

export default UserProfile;
