import React, {
  useContext,
  useEffect,
  useRef,
  useState
} from "react";

// Legacy stylesheet stays imported: its global h2/label/input rules still
// style other pages until the CSS cleanup phase.
import "./UserProfile.css";

import "./AtProfile.css";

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
  Dialog,
  Input
} from "../ui";


// Storage keys and shape are unchanged:
//   userProfile  → JSON { name, email, phone, address, city, state, categories }
//   profileImage → data URL string
const PROFILE_KEY = "userProfile";

const IMAGE_KEY = "profileImage";

const PROFILE_FIELDS = ["name", "email", "phone", "address", "city", "state", "categories"];


// Saved values override the defaults key for key; missing fields fall back
// to "" so every input stays controlled.
const mergeSavedProfile = (current, saved) => {

  const next = { ...current, ...saved };

  PROFILE_FIELDS.forEach((key) => {
    if (next[key] === undefined || next[key] === null) next[key] = "";
  });

  return next;
};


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

  // Last saved values, so Cancel can undo unsaved edits.
  const [savedProfile, setSavedProfile] = useState(defaultProfile);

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

      setProfile((current) => mergeSavedProfile(current, savedProfile));

      setSavedProfile((current) => mergeSavedProfile(current, savedProfile));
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

      setSavedProfile(profile);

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


  const isDirty = PROFILE_FIELDS.some((key) => profile[key] !== savedProfile[key]);

  const handleCancel = () => {

    setProfile(savedProfile);

    setPhoneError("");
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


  const displayName = profile.name || user?.name || "Your name";


  return (

    <section className="at-prof" aria-labelledby="at-prof-title">

      <div className="at-prof__inner">

        <form className="at-card at-prof__card" onSubmit={handleSave} noValidate>

          <p className="at-label">Profile</p>

          {/* ---------- Identity + photo ---------- */}

          <div className="at-prof__who">

            <div className="at-prof__avatar">
              {profileImage ? (
                <img src={profileImage} alt="Your profile photo" />
              ) : (
                <span aria-hidden="true">{initial}</span>
              )}
            </div>

            <div className="at-prof__id">
              <h1 id="at-prof-title" className="at-h3 at-prof__name">{displayName}</h1>
              <p className="at-small at-prof__email">{user?.email}</p>

              <div className="at-prof__photo-actions">
                <button
                  type="button"
                  className="at-btn at-btn--ghost at-btn--sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FiCamera aria-hidden="true" />
                  {profileImage ? "Change Photo" : "Add Photo"}
                </button>

                {profileImage && (
                  <button
                    type="button"
                    className="at-prof__link-btn"
                    onClick={handleRemovePhoto}
                  >
                    <FiTrash2 aria-hidden="true" />
                    Remove Photo
                  </button>
                )}
              </div>
            </div>

            <input
              type="file"
              accept="image/*"
              hidden
              ref={fileInputRef}
              onChange={handlePhotoChange}
              data-testid="profile-photo-input"
            />

          </div>


          {/* ---------- Details ---------- */}

          <div className="at-prof__fields">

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
              label="Phone (optional)"
              type="tel"
              name="phone"
              inputMode="numeric"
              value={profile.phone}
              onChange={handlePhoneChange}
              placeholder="1234567890"
              helperText="10 digits."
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
              label="Preferred styles"
              name="categories"
              value={profile.categories}
              onChange={handleChange}
              placeholder="Casual, Formal..."
              className="at-prof__wide"
            />

          </div>

          <div className="at-prof__actions">

            <button
              type="submit"
              className="at-btn at-btn--primary at-btn--sm"
              disabled={saving}
              aria-busy={saving || undefined}
            >
              {saving ? "Saving..." : "Save changes"}
            </button>

            <button
              type="button"
              className="at-btn at-btn--ghost at-btn--sm"
              onClick={handleCancel}
              disabled={saving || !isDirty}
            >
              Cancel
            </button>

          </div>

          <p className="at-small at-prof__note">Stored on this device only.</p>

        </form>


        {/* ---------- Sign out ---------- */}

        <div className="at-card at-prof__card at-prof__signout">

          <div>
            <h2 className="at-h3 at-prof__signout-title">Sign out</h2>
            <p className="at-small">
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
