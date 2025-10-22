import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    StyleSheet,
    View,
    Text,
    TouchableOpacity,
    StatusBar,
    Dimensions,
    TextInput,
    ScrollView,
    Image,
    Alert,
    SafeAreaView,
} from 'react-native';

// Main color palette
const COLORS = {
    primaryRed: '#FA4A0C',
    darkRed: '#E6400B',
    white: '#FFFFFF',
    blueAccent: '#3A9BEA',
    lightBackground: '#F2F2F2',
    textGray: '#808080',
    darkText: '#333333',
    mediumGray: '#BBBBBB',
    lightGray: '#F5F5F5',
    transparent: 'transparent',
    redHeart: '#FF0000',
    greenSuccess: '#4CAF50',
};

// --- ICONS ---
const ICONS = {
    menu: '☰',
    cart: '🛒',
    search: '🔍',
    home: '🏠',
    heart: '❤️',
    profile: '👤',
    history: '⌚',
    back: 'ᐸ',
    cartLarge: '🛍️',
    favoriteUnfilled: '♡',
    swipeDelete: '👈',
    card: '💳',
    bank: '🏦',
    checked: '⦿',
    unchecked: '⚆',
    forward: 'ᐳ',
    edit: '✏️',
    save: '✅',
};

// --- Types and Interfaces ---
type Screen = 'Splash' | 'Auth' | 'Home' | 'Detail' | 'Cart' | 'Delivery' | 'Payment' | 'Profile' | 'EditProfile' | 'AdminMenu';

interface MenuItem {
    id: string;
    name: string;
    price: string;
    priceValue: number;
    priceCurrency: string;
    image: number;
    description?: string;
}

interface CartItem extends MenuItem {
    quantity: number;
}

interface UserProfile {
    uid: string;
    name: string;
    email: string;
    phone: string;
    address: string;
}

type FirebaseAuthUser = { uid: string; email?: string | null; } | any;

// Default profile structure
const DEFAULT_USER_PROFILE: UserProfile = {
    uid: '',
    name: 'Guest User',
    email: '',
    phone: '+27 82 555 1234',
    address: '15 Uti Street, Effurun, Delta State (Please Update)',
};

// --- FIREBASE SETUP ---
let initializeApp: any;
let getFirestore: any;
let getAuth: any;
let signInAnonymously: any;
let signInWithCustomToken: any;
let onAuthStateChanged: any;
let doc: any;
let setDoc: any;
let getDoc: any;
let onSnapshot: any;
let updateDoc: any;

try {
    const firebaseAppModule = require('firebase/app');
    initializeApp = firebaseAppModule.initializeApp || (firebaseAppModule.default && firebaseAppModule.default.initializeApp);

    try {
        const firestoreModule = require('firebase/firestore');
        getFirestore = firestoreModule.getFirestore || (firestoreModule.default && firestoreModule.default.getFirestore);
        doc = firestoreModule.doc || (firestoreModule.default && firestoreModule.default.doc);
        setDoc = firestoreModule.setDoc || (firestoreModule.default && firestoreModule.default.setDoc);
        getDoc = firestoreModule.getDoc || (firestoreModule.default && firestoreModule.default.getDoc);
        onSnapshot = firestoreModule.onSnapshot || (firestoreModule.default && firestoreModule.default.onSnapshot);
        updateDoc = firestoreModule.updateDoc || (firestoreModule.default && firestoreModule.default.updateDoc);
    } catch (e) { /* Firestore not available */ }

    try {
        const authMod = require('firebase/auth');
        getAuth = authMod.getAuth || (authMod.default && authMod.default.getAuth);
        signInAnonymously = authMod.signInAnonymously || (authMod.default && authMod.default.signInAnonymously);
        signInWithCustomToken = authMod.signInWithCustomToken || (authMod.default && authMod.default.signInWithCustomToken);
        onAuthStateChanged = authMod.onAuthStateChanged || (authMod.default && authMod.default.onAuthStateChanged);
    } catch (e) { /* Auth not available */ }
} catch (e) {
    console.warn('Firebase modules not available in this environment.');
}

// Firebase configuration
const firebaseConfig: Record<string, any> = (typeof process !== 'undefined' && (process.env as any).FIREBASE_CONFIG)
    ? JSON.parse((process.env as any).FIREBASE_CONFIG)
    : {};

const appId: string = (typeof process !== 'undefined' && (process.env as any).APP_ID) ? (process.env as any).APP_ID : 'canvas-default-app';
const initialAuthToken: string = (typeof process !== 'undefined' && (process.env as any).INITIAL_AUTH_TOKEN) ? (process.env as any).INITIAL_AUTH_TOKEN : '';

let firebaseApp: any;
let db: any;
let auth: any;

if (initializeApp && Object.keys(firebaseConfig).length > 0) {
    try {
        firebaseApp = initializeApp(firebaseConfig);
        db = getFirestore(firebaseApp);
        auth = getAuth(firebaseApp);
    } catch (e) {
        console.error("Firebase initialization failed:", e);
    }
} else {
    db = null;
    auth = null;
}

// Initial menu items data
const initialMenuItems: MenuItem[] = [
    {
        id: '1',
        name: 'Full SA Breakfast',
        price: 'R 95.00',
        priceValue: 95.00,
        priceCurrency: 'R',
        image: require('./assets/images/fullbreakfast.jpg'),
        description: 'Two eggs, crispy bacon, grilled boerewors, fried tomato, mushrooms, and toast.',
    },
    // Add other menu items here
];

// Firebase utility functions
const getUserProfileDocRef = (uid: string) => {
    if (!db) throw new Error("Firestore not initialized");
    return doc(db, 'artifacts', appId, 'users', uid, 'profile', 'details');
};

const getMenuDocRef = () => {
    if (!db) throw new Error("Firestore not initialized");
    return doc(db, 'artifacts', appId, 'config', 'menu');
};

const saveUserProfile = async (profileData: UserProfile) => {
    try {
        const docRef = getUserProfileDocRef(profileData.uid);
        await setDoc(docRef, profileData, { merge: true });
        console.log("Profile saved successfully for UID:", profileData.uid);
    } catch (error) {
        console.error("Error saving user profile:", error);
    }
};

const initializeOrGetMenu = async (): Promise<MenuItem[]> => {
    if (!db) return initialMenuItems;
    try {
        const docRef = getMenuDocRef();
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists() || !docSnap.data().items || docSnap.data().items.length === 0) {
            await setDoc(docRef, { items: initialMenuItems });
            return initialMenuItems;
        }
        return docSnap.data().items as MenuItem[];
    } catch (error) {
        console.error("Error initializing/getting menu:", error);
        return initialMenuItems;
    }
};

const updateMenuItem = async (updatedItem: MenuItem) => {
    if (!db) return;
    try {
        const docRef = getMenuDocRef();
        const menuSnap = await getDoc(docRef);
        if (menuSnap.exists()) {
            const items = menuSnap.data().items as MenuItem[];
            const updatedItems = items.map(item =>
                item.id === updatedItem.id ? updatedItem : item
            );
            await updateDoc(docRef, { items: updatedItems });
            Alert.alert("Success", `${updatedItem.name} updated successfully!`);
        }
    } catch (error) {
        console.error("Error updating menu item:", error);
        Alert.alert("Error", "Failed to update item in Firestore.");
    }
};

// Component styles
const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.lightBackground,
    },
    scrollView: {
        flex: 1,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: COLORS.darkText,
        padding: 16,
        textAlign: 'center',
    },
    menuItem: {
        backgroundColor: COLORS.white,
        padding: 16,
        marginHorizontal: 16,
        marginVertical: 8,
        borderRadius: 8,
        elevation: 2,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
    },
    itemName: {
        fontSize: 18,
        fontWeight: '600',
        color: COLORS.darkText,
    },
    itemPrice: {
        fontSize: 16,
        color: COLORS.primaryRed,
        marginTop: 4,
    },
});

// Add your component imports and style definitions here

// Main App component
const App: React.FC = () => {
    const [currentScreen, setCurrentScreen] = useState<Screen>('Splash');
    const [menuItems, setMenuItems] = useState<MenuItem[]>(initialMenuItems);
    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
    const [user, setUser] = useState<FirebaseAuthUser | null>(null);
    const [isAdmin, setIsAdmin] = useState(false);
    const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_USER_PROFILE);

    // Calculate cart total
    const cartTotal = useMemo(() => {
        return cartItems.reduce((total, item) => total + (item.priceValue * item.quantity), 0);
    }, [cartItems]);

    // Handle auth success
    const handleAuthSuccess = (user: FirebaseAuthUser, isAdmin: boolean) => {
        setUser(user);
        setIsAdmin(isAdmin);
        setCurrentScreen('Home');
    };

    // Handle add to cart
    const handleAddToCart = (item: MenuItem, quantity: number) => {
        setCartItems(prev => {
            const existingItem = prev.find(i => i.id === item.id);
            if (existingItem) {
                return prev.map(i => i.id === item.id ? {...i, quantity: i.quantity + quantity} : i);
            }
            return [...prev, {...item, quantity}];
        });
        setCurrentScreen('Home');
    };

    // Handle cart item quantity update
    const handleUpdateCartItemQuantity = (id: string, newQuantity: number) => {
        if (newQuantity <= 0) {
            setCartItems(prev => prev.filter(item => item.id !== id));
        } else {
            setCartItems(prev => prev.map(item => 
                item.id === id ? {...item, quantity: newQuantity} : item
            ));
        }
    };

    // Render current screen
    const renderScreen = () => {
        switch (currentScreen) {
            case 'Splash':
                return <SplashScreen onGetStarted={() => setCurrentScreen('Auth')} />;
            case 'Auth':
                return <AuthScreen onAuthSuccess={handleAuthSuccess} />;
            case 'Home':
                return (
                    <HomeScreen
                        onViewCart={() => setCurrentScreen('Cart')}
                        onViewDetails={(item) => {
                            setSelectedItem(item);
                            setCurrentScreen('Detail');
                        }}
                        onViewProfile={() => setCurrentScreen('Profile')}
                        cartItemCount={cartItems.length}
                        onLogout={() => {
                            setUser(null);
                            setCurrentScreen('Auth');
                        }}
                        isAdmin={isAdmin}
                        onViewAdmin={() => setCurrentScreen('AdminMenu')}
                        menuItems={menuItems}
                    />
                );
            case 'Detail':
                return selectedItem ? (
                    <DetailScreen
                        item={selectedItem}
                        onBack={() => setCurrentScreen('Home')}
                        onAddToCart={handleAddToCart}
                    />
                ) : null;
            case 'Cart':
                return (
                    <CartScreen
                        cartItems={cartItems}
                        totalAmount={cartTotal}
                        currency="R"
                        onBack={() => setCurrentScreen('Home')}
                        onCheckout={() => setCurrentScreen('Delivery')}
                        onUpdateQuantity={handleUpdateCartItemQuantity}
                        onRemoveItem={(id) => setCartItems(prev => prev.filter(item => item.id !== id))}
                    />
                );
            case 'Profile':
                return (
                    <ProfileScreen
                        onBack={() => setCurrentScreen('Home')}
                        onEdit={() => setCurrentScreen('EditProfile')}
                        onLogout={() => {
                            setUser(null);
                            setCurrentScreen('Auth');
                        }}
                        userProfile={userProfile}
                    />
                );
            case 'EditProfile':
                return (
                    <EditProfileScreen
                        onBack={() => setCurrentScreen('Profile')}
                        onSave={async (profileData) => {
                            if (user) {
                                const updatedProfile = { ...profileData, uid: user.uid };
                                await saveUserProfile(updatedProfile);
                                setUserProfile(updatedProfile);
                                setCurrentScreen('Profile');
                            }
                        }}
                        initialProfile={userProfile}
                    />
                );
            case 'AdminMenu':
                return (
                    <AdminMenuScreen
                        onBack={() => setCurrentScreen('Home')}
                        menuItems={menuItems}
                        onMenuItemUpdate={updateMenuItem}
                    />
                );
            default:
                return null;
        }
    };

    return (
        <View style={styles.container}>
            <StatusBar barStyle="dark-content" />
            {renderScreen()}
        </View>
    );
};

export default App;