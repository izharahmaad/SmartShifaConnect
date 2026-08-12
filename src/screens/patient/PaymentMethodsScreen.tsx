// src/screens/patient/PaymentMethodsScreen.tsx
import React, { useState, useRef } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  Animated, Platform, StatusBar, Easing, Alert, TextInput,
  Image, Modal, ActivityIndicator, ScrollView, KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons }       from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useTheme }       from '../../context/ThemeContext';
import { useAuth }        from '../../context/AuthContext';

const IS_IOS   = Platform.OS === 'ios';
const STATUS_H = IS_IOS ? 50 : StatusBar.currentHeight ?? 24;

// ImgBB API Configuration
const IMGBB_KEY = 'e7c0f9b29f8e6158c3ea1a12f12300e5';

const uploadToImgBB = async (base64: string): Promise<string> => {
  const form = new FormData();
  form.append('key', IMGBB_KEY);
  form.append('image', base64);
  const res  = await fetch('https://api.imgbb.com/1/upload', { method: 'POST', body: form });
  const json = await res.json();
  if (!json.success) throw new Error(json.error?.message ?? 'Image upload failed');
  return json.data.display_url as string;
};

const CARD_COLORS: [string, string][] = [
  ['#6366F1', '#4F46E5'],
  ['#10B981', '#059669'],
  ['#F59E0B', '#D97706'],
  ['#EF4444', '#DC2626'],
  ['#06B6D4', '#0891B2'],
  ['#8B5CF6', '#7C3AED'],
];

interface PaymentMethod {
  id: string;
  type: string;
  label: string;
  last4?: string;
  expiry?: string;
  isDefault?: boolean;
}

interface PendingPayment {
  id: string;
  amount: number;
  method: 'easypaisa' | 'jazzcash' | 'bank';
  receiptUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNumber: string;
  transactionId?: string;
  notes?: string;
  createdAt: Date;
}

const METHODS = [
  { type: 'easypaisa', label: 'EasyPaisa', icon: 'phone-portrait-outline', adminNumber: '0345-1234567', color: '#F59E0B', bgGradient: ['#F59E0B', '#D97706'] as [string, string] },
  { type: 'jazzcash',  label: 'JazzCash', icon: 'wallet-outline', adminNumber: '0300-7654321', color: '#10B981', bgGradient: ['#10B981', '#059669'] as [string, string] },
  { type: 'bank',      label: 'Bank Transfer', icon: 'business-outline', adminNumber: 'PK92ABCD0000000000000000', color: '#6366F1', bgGradient: ['#6366F1', '#4F46E5'] as [string, string] },
];

// Admin configuration
const ADMIN_CONFIG = {
  easypaisaNumber: '0345-1234567',
  jazzcashNumber: '0300-7654321',
  bankAccount: 'PK92ABCD0000000000000000',
  bankName: 'Habib Bank Limited',
  accountTitle: 'ShifaConnect Healthcare',
};

// Dummy data for UI demonstration
const DUMMY_METHODS: PaymentMethod[] = [
  { id: '1', type: 'easypaisa', label: 'EasyPaisa Wallet', last4: '4567', isDefault: true },
  { id: '2', type: 'jazzcash', label: 'JazzCash Wallet', last4: '8901', isDefault: false },
  { id: '3', type: 'card', label: 'Visa •••• 1234', last4: '1234', expiry: '08/27', isDefault: false },
];

const DUMMY_HISTORY: PendingPayment[] = [
  { 
    id: '1', 
    amount: 2000, 
    method: 'easypaisa', 
    receiptUrl: 'https://i.ibb.co/placeholder1.jpg', 
    status: 'approved',
    adminNumber: '0345-1234567',
    transactionId: 'EP123456789',
    createdAt: new Date(Date.now() - 86400000 * 2),
  },
  { 
    id: '2', 
    amount: 1500, 
    method: 'jazzcash', 
    receiptUrl: 'https://i.ibb.co/placeholder2.jpg', 
    status: 'pending',
    adminNumber: '0300-7654321',
    createdAt: new Date(Date.now() - 3600000),
  },
];

export const PaymentMethodsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { colors } = useTheme() as any;
  const { user }   = useAuth()  as any;

  const [methods] = useState<PaymentMethod[]>(DUMMY_METHODS);
  const [pendingPayments] = useState<PendingPayment[]>(DUMMY_HISTORY);

  // Payment Modal States
  const [paymentModal, setPaymentModal] = useState(false);
  const [selectedMethod, setSelectedMethod] = useState<typeof METHODS[0] | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [transactionId, setTransactionId] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [receiptImage, setReceiptImage] = useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [historyModal, setHistoryModal] = useState(false);

  const fadeA = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  React.useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeA, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 60,
        friction: 10,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const pickReceiptImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Please allow access to photos to upload receipt');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.7,
      base64: true,
    });

    if (!result.canceled && result.assets[0].base64) {
      setUploadingReceipt(true);
      try {
        const url = await uploadToImgBB(result.assets[0].base64);
        setReceiptImage(url);
      } catch (err) {
        Alert.alert('Upload failed', 'Could not upload receipt. Please try again.');
      } finally {
        setUploadingReceipt(false);
      }
    }
  };

  const submitPayment = async () => {
    if (!selectedMethod || !paymentAmount || !receiptImage) {
      Alert.alert('Missing info', 'Please fill all fields and upload receipt');
      return;
    }

    const amount = parseFloat(paymentAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid amount', 'Please enter a valid amount');
      return;
    }

    setSubmittingPayment(true);
    
    setTimeout(() => {
      setSubmittingPayment(false);
      Alert.alert(
        'Payment Submitted',
        'Your payment receipt has been submitted for verification. The admin will review and approve it shortly. You will be notified once confirmed.',
        [{ text: 'OK', onPress: () => resetPaymentModal() }]
      );
    }, 1500);
  };

  const resetPaymentModal = () => {
    setPaymentModal(false);
    setSelectedMethod(null);
    setPaymentAmount('');
    setTransactionId('');
    setPaymentNotes('');
    setReceiptImage(null);
  };

  const openPaymentModal = (method: typeof METHODS[0]) => {
    setSelectedMethod(method);
    setPaymentModal(true);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved': return '#10B981';
      case 'rejected': return '#EF4444';
      default: return '#F59E0B';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'approved': return 'checkmark-circle';
      case 'rejected': return 'close-circle';
      default: return 'time';
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    Alert.alert('Copied', `${label} copied to clipboard`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Header - Clean without balance */}
      <LinearGradient
        colors={['#06B6D4', '#0891B2']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={PM.hdr}
      >
        <View style={PM.glow} pointerEvents="none" />
        <View style={PM.navRow}>
          <TouchableOpacity
            style={PM.backBtn}
            onPress={() => navigation.goBack()}
            activeOpacity={0.85}
          >
            <Ionicons name="arrow-back" size={20} color="#FFF" />
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={PM.hTitle}>Payments</Text>
            <Text style={PM.hSub}>
              {methods.length} method{methods.length !== 1 ? 's' : ''} linked
            </Text>
          </View>
          <TouchableOpacity 
            style={[PM.backBtn, { backgroundColor: 'rgba(255,255,255,0.18)' }]}
            onPress={() => setHistoryModal(true)}
          >
            <Ionicons name="time-outline" size={20} color="#FFF" />
            {pendingPayments.filter(p => p.status === 'pending').length > 0 && (
              <View style={PM.notificationBadge}>
                <Text style={PM.notificationText}>
                  {pendingPayments.filter(p => p.status === 'pending').length}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* Pending Alert */}
        {pendingPayments.filter(p => p.status === 'pending').length > 0 && (
          <TouchableOpacity 
            style={PM.pendingAlert}
            onPress={() => setHistoryModal(true)}
          >
            <Ionicons name="alert-circle" size={16} color="#F59E0B" />
            <Text style={PM.pendingAlertText}>
              {pendingPayments.filter(p => p.status === 'pending').length} payment(s) awaiting verification
            </Text>
            <Ionicons name="chevron-forward" size={14} color="#F59E0B" />
          </TouchableOpacity>
        )}
      </LinearGradient>

      <Animated.View style={[{ flex: 1 }, { opacity: fadeA, transform: [{ translateY: slideAnim }] }]}>
        <FlatList
          data={methods}
          keyExtractor={m => m.id}
          contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <View style={{ marginBottom: 20 }}>
              {/* Add Funds Section - Professional UI */}
              <View style={PM.addFundsContainer}>
                <View style={PM.addFundsHeader}>
                  <View style={PM.addFundsTitleRow}>
                    <Ionicons name="add-circle" size={24} color={colors.primary} />
                    <Text style={[PM.addFundsMainTitle, { color: colors.text }]}>
                      Add Funds
                    </Text>
                  </View>
                  <Text style={[PM.addFundsSubtitleMain, { color: colors.textSecondary }]}>
                    Top up your wallet via any of these methods
                  </Text>
                </View>

                {/* Payment Method Cards */}
                <View style={PM.paymentMethodsGrid}>
                  {METHODS.map((method) => (
                    <TouchableOpacity 
                      key={method.type}
                      style={PM.methodCard}
                      onPress={() => openPaymentModal(method)}
                      activeOpacity={0.9}
                    >
                      <LinearGradient
                        colors={method.bgGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={PM.methodCardGradient}
                      >
                        <View style={PM.methodCardContent}>
                          <View style={PM.methodIconContainer}>
                            <Ionicons name={method.icon as any} size={32} color="#FFF" />
                          </View>
                          <Text style={PM.methodCardName}>{method.label}</Text>
                          <View style={PM.methodNumberBox}>
                            <Text style={PM.methodNumberText} numberOfLines={1}>
                              {method.adminNumber}
                            </Text>
                          </View>
                          <TouchableOpacity 
                            style={PM.copyIconButton}
                            onPress={(e) => {
                              e.stopPropagation();
                              copyToClipboard(method.adminNumber, method.label);
                            }}
                          >
                            <Ionicons name="copy-outline" size={16} color="#FFF" />
                          </TouchableOpacity>
                        </View>
                        <View style={PM.payButtonContainer}>
                          <View style={PM.payButton}>
                            <Text style={PM.payButtonText}>Pay Now</Text>
                            <Ionicons name="arrow-forward" size={14} color="#FFF" />
                          </View>
                        </View>
                      </LinearGradient>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* Instructions Card */}
                <View style={[PM.instructionsCard, { backgroundColor: colors.card ?? colors.surface, borderColor: colors.border }]}>
                  <View style={PM.instructionsIcon}>
                    <Ionicons name="information-circle" size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[PM.instructionsTitle, { color: colors.text }]}>
                      How to add funds
                    </Text>
                    <Text style={[PM.instructionsText, { color: colors.textSecondary }]}>
                      1. Send money to any account above{'\n'}
                      2. Take a screenshot of the confirmation{'\n'}
                      3. Tap "Pay Now" and upload your receipt{'\n'}
                      4. Admin will verify within 2-4 hours
                    </Text>
                  </View>
                </View>
              </View>

              {/* Linked Methods Section */}
              <Text
                style={{
                  color: colors.textTertiary,
                  fontSize: 11,
                  fontWeight: '800',
                  letterSpacing: 1,
                  marginBottom: 12,
                  marginTop: 8,
                }}
              >
                SAVED METHODS
              </Text>
            </View>
          }
          renderItem={({ item, index }) => (
            <View style={{ marginBottom: 14 }}>
              <LinearGradient
                colors={CARD_COLORS[index % CARD_COLORS.length]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={PM.cardGrad}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={PM.cardIcon}>
                    <Ionicons
                      name={
                        (METHODS.find(m => m.type === item.type)?.icon ??
                          'wallet-outline') as any
                      }
                      size={22}
                      color="#FFF"
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        color: '#FFF',
                        fontSize: 16,
                        fontWeight: '800',
                      }}
                    >
                      {item.label}
                    </Text>
                    {item.last4 && (
                      <Text
                        style={{
                          color: 'rgba(255,255,255,0.8)',
                          fontSize: 12,
                        }}
                      >
                        •••• {item.last4}
                      </Text>
                    )}
                    {item.expiry && (
                      <Text
                        style={{
                          color: 'rgba(255,255,255,0.7)',
                          fontSize: 11,
                        }}
                      >
                        Expires {item.expiry}
                      </Text>
                    )}
                  </View>
                  {item.isDefault && (
                    <View style={PM.defaultBadge}>
                      <Text
                        style={{
                          color: '#FFF',
                          fontSize: 10,
                          fontWeight: '800',
                        }}
                      >
                        DEFAULT
                      </Text>
                    </View>
                  )}
                  <TouchableOpacity hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Ionicons name="trash-outline" size={18} color="rgba(255,255,255,0.85)" />
                  </TouchableOpacity>
                </View>
              </LinearGradient>
            </View>
          )}
          ListFooterComponent={
            <View style={{ marginTop: 24 }}>
              <Text
                style={{
                  color: colors.textTertiary,
                  fontSize: 11,
                  fontWeight: '800',
                  letterSpacing: 1,
                  marginBottom: 8,
                }}
              >
                ADD NEW METHOD
              </Text>
              {METHODS.map(m => (
                <TouchableOpacity key={m.type} activeOpacity={0.85}>
                  <View
                    style={[
                      PM.addRow,
                      {
                        backgroundColor: colors.card ?? colors.surface,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 13,
                        backgroundColor: m.color + '18',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={m.icon as any} size={18} color={m.color} />
                    </View>
                    <Text
                      style={{
                        flex: 1,
                        color: colors.text,
                        fontSize: 14,
                        fontWeight: '700',
                      }}
                    >
                      {m.label}
                    </Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                      <Ionicons name="add-circle-outline" size={18} color={m.color} />
                      <Text style={{ color: m.color, fontSize: 12, fontWeight: '700' }}>
                        Add
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}

              <View style={{ marginTop: 20, paddingHorizontal: 4 }}>
                <Text
                  style={{
                    color: colors.textTertiary,
                    fontSize: 11,
                    lineHeight: 16,
                    textAlign: 'center',
                  }}
                >
                  Need help? Contact support at support@shifaconnect.com
                </Text>
              </View>
            </View>
          }
        />
      </Animated.View>

      {/* Payment Modal */}
      <Modal
        visible={paymentModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => !submittingPayment && resetPaymentModal()}
      >
        <View style={PM.modalOverlay}>
          <KeyboardAvoidingView 
            behavior={IS_IOS ? 'padding' : 'height'}
            style={PM.modalContainer}
          >
            <View style={[PM.modalContent, { backgroundColor: colors.card ?? colors.surface }]}>
              <View style={PM.modalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[
                    PM.modalIcon, 
                    { backgroundColor: selectedMethod?.color ? selectedMethod.color + '20' : colors.primary + '20' }
                  ]}>
                    <Ionicons 
                      name={selectedMethod?.icon as any || 'wallet-outline'} 
                      size={24} 
                      color={selectedMethod?.color || colors.primary} 
                    />
                  </View>
                  <View>
                    <Text style={[PM.modalTitle, { color: colors.text }]}>
                      Submit Payment
                    </Text>
                    <Text style={[PM.modalSubtitle, { color: colors.textSecondary }]}>
                      {selectedMethod?.label}
                    </Text>
                  </View>
                </View>
                <TouchableOpacity 
                  onPress={() => !submittingPayment && resetPaymentModal()}
                  disabled={submittingPayment}
                >
                  <Ionicons name="close" size={24} color={colors.textTertiary} />
                </TouchableOpacity>
              </View>

              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 500 }}>
                {/* Admin Info Card */}
                <View style={[PM.adminInfoCard, { backgroundColor: (selectedMethod?.color || colors.primary) + '10', borderColor: (selectedMethod?.color || colors.primary) + '30' }]}>
                  <Ionicons name="information-circle-outline" size={24} color={selectedMethod?.color || colors.primary} />
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[PM.adminInfoTitle, { color: colors.text }]}>
                      Send to this {selectedMethod?.label} account
                    </Text>
                    <Text style={[PM.adminInfoNumber, { color: selectedMethod?.color || colors.primary }]}>
                      {selectedMethod?.adminNumber}
                    </Text>
                    {selectedMethod?.type === 'bank' && (
                      <Text style={[PM.adminInfoSub, { color: colors.textSecondary }]}>
                        {ADMIN_CONFIG.bankName} - {ADMIN_CONFIG.accountTitle}
                      </Text>
                    )}
                  </View>
                  <TouchableOpacity 
                    style={[PM.copyButtonModal, { backgroundColor: (selectedMethod?.color || colors.primary) + '20' }]}
                    onPress={() => copyToClipboard(selectedMethod?.adminNumber || '', selectedMethod?.label || '')}
                  >
                    <Ionicons name="copy-outline" size={18} color={selectedMethod?.color || colors.primary} />
                  </TouchableOpacity>
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={[PM.inputLabel, { color: colors.textTertiary }]}>
                    Amount Sent (PKR) *
                  </Text>
                  <TextInput
                    value={paymentAmount}
                    onChangeText={setPaymentAmount}
                    keyboardType="numeric"
                    placeholder="e.g., 2000"
                    style={[PM.textInput, { 
                      color: colors.text, 
                      borderColor: colors.border,
                      backgroundColor: colors.surface 
                    }]}
                    placeholderTextColor={colors.textTertiary}
                    editable={!submittingPayment}
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={[PM.inputLabel, { color: colors.textTertiary }]}>
                    Transaction ID
                  </Text>
                  <TextInput
                    value={transactionId}
                    onChangeText={setTransactionId}
                    placeholder="e.g., ABC123456789 (optional)"
                    style={[PM.textInput, { 
                      color: colors.text, 
                      borderColor: colors.border,
                      backgroundColor: colors.surface 
                    }]}
                    placeholderTextColor={colors.textTertiary}
                    editable={!submittingPayment}
                  />
                </View>

                <View style={{ marginBottom: 16 }}>
                  <Text style={[PM.inputLabel, { color: colors.textTertiary }]}>
                    Payment Receipt *
                  </Text>
                  <TouchableOpacity
                    onPress={pickReceiptImage}
                    disabled={uploadingReceipt || submittingPayment}
                    style={[PM.uploadBox, { 
                      borderColor: receiptImage ? '#10B981' : colors.border,
                      backgroundColor: receiptImage ? '#10B981' + '08' : colors.surface 
                    }]}
                  >
                    {uploadingReceipt ? (
                      <ActivityIndicator size="large" color={colors.primary} />
                    ) : receiptImage ? (
                      <View style={{ alignItems: 'center' }}>
                        <Image source={{ uri: receiptImage }} style={PM.receiptPreview} />
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 }}>
                          <Ionicons name="checkmark-circle" size={18} color="#10B981" />
                          <Text style={{ color: '#10B981', fontSize: 13, fontWeight: '700' }}>
                            Receipt uploaded
                          </Text>
                        </View>
                        <TouchableOpacity onPress={pickReceiptImage} style={{ marginTop: 8 }}>
                          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
                            Change receipt
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                      <View style={{ alignItems: 'center' }}>
                        <View style={[PM.uploadIcon, { backgroundColor: colors.primary + '15' }]}>
                          <Ionicons name="receipt-outline" size={28} color={colors.primary} />
                        </View>
                        <Text style={[PM.uploadText, { color: colors.text }]}>
                          Upload payment receipt
                        </Text>
                        <Text style={[PM.uploadHint, { color: colors.textTertiary }]}>
                          Screenshot or photo of confirmation
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>

                <View style={{ marginBottom: 20 }}>
                  <Text style={[PM.inputLabel, { color: colors.textTertiary }]}>
                    Additional Notes
                  </Text>
                  <TextInput
                    value={paymentNotes}
                    onChangeText={setPaymentNotes}
                    placeholder="Any extra information for admin..."
                    multiline
                    numberOfLines={3}
                    style={[PM.textInput, PM.textArea, { 
                      color: colors.text, 
                      borderColor: colors.border,
                      backgroundColor: colors.surface,
                      textAlignVertical: 'top',
                      paddingTop: 12,
                    }]}
                    placeholderTextColor={colors.textTertiary}
                    editable={!submittingPayment}
                  />
                </View>
              </ScrollView>

              <TouchableOpacity
                onPress={submitPayment}
                disabled={!paymentAmount || !receiptImage || submittingPayment}
                style={{ marginTop: 8 }}
              >
                <LinearGradient
                  colors={(!paymentAmount || !receiptImage) ? 
                    [colors.textTertiary, colors.textTertiary] : 
                    [(selectedMethod?.color || '#22C55E'), (selectedMethod?.color || '#16A34A')]
                  }
                  start={{ x: 0, y: 0 }} 
                  end={{ x: 1, y: 0 }}
                  style={[
                    PM.submitBtn,
                    { opacity: (!paymentAmount || !receiptImage || submittingPayment) ? 0.6 : 1 }
                  ]}
                >
                  {submittingPayment ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <>
                      <Ionicons name="paper-plane-outline" size={20} color="#FFF" />
                      <Text style={PM.submitBtnText}>Submit for Verification</Text>
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* History Modal */}
      <Modal
        visible={historyModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setHistoryModal(false)}
      >
        <View style={PM.modalOverlay}>
          <View style={[PM.modalContent, { backgroundColor: colors.card ?? colors.surface, maxHeight: '80%' }]}>
            <View style={PM.modalHeader}>
              <Text style={[PM.modalTitle, { color: colors.text }]}>Payment History</Text>
              <TouchableOpacity onPress={() => setHistoryModal(false)}>
                <Ionicons name="close" size={24} color={colors.textTertiary} />
              </TouchableOpacity>
            </View>

            {pendingPayments.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 40 }}>
                <Ionicons name="receipt-outline" size={48} color={colors.textTertiary} />
                <Text style={{ color: colors.textSecondary, marginTop: 12, fontSize: 14 }}>
                  No payments yet
                </Text>
              </View>
            ) : (
              <FlatList
                data={pendingPayments}
                keyExtractor={item => item.id}
                showsVerticalScrollIndicator={false}
                renderItem={({ item }) => (
                  <View style={[PM.historyItem, { borderBottomColor: colors.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={[PM.historyIcon, { backgroundColor: getStatusColor(item.status) + '15' }]}>
                        <Ionicons 
                          name={getStatusIcon(item.status) as any} 
                          size={20} 
                          color={getStatusColor(item.status)} 
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '700' }}>
                            PKR {item.amount.toLocaleString()}
                          </Text>
                          <View style={[PM.statusBadge, { backgroundColor: getStatusColor(item.status) + '15' }]}>
                            <Text style={{ 
                              color: getStatusColor(item.status), 
                              fontSize: 10, 
                              fontWeight: '800',
                              textTransform: 'uppercase',
                            }}>
                              {item.status}
                            </Text>
                          </View>
                        </View>
                        <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>
                          {item.method === 'easypaisa' ? 'EasyPaisa' : item.method === 'jazzcash' ? 'JazzCash' : 'Bank'} • {item.adminNumber}
                        </Text>
                        {item.transactionId ? (
                          <Text style={{ color: colors.textTertiary, fontSize: 11, marginTop: 1 }}>
                            Txn: {item.transactionId}
                          </Text>
                        ) : null}
                        <Text style={{ color: colors.textTertiary, fontSize: 10, marginTop: 4 }}>
                          {item.createdAt.toLocaleString()}
                        </Text>
                      </View>
                    </View>
                    
                    {item.receiptUrl ? (
                      <TouchableOpacity style={PM.viewReceiptBtn}>
                        <Ionicons name="receipt-outline" size={16} color={colors.primary} />
                        <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
                          View Receipt
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const PM = StyleSheet.create({
  hdr: {
    paddingTop: STATUS_H + 12,
    paddingHorizontal: 18,
    paddingBottom: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  glow: {
    position: 'absolute',
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(255,255,255,0.08)',
    top: -60,
    right: -40,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  notificationBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
  },
  notificationText: {
    color: '#FFF',
    fontSize: 9,
    fontWeight: '800',
  },
  pendingAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  pendingAlertText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  hTitle: { color: '#FFF', fontSize: 20, fontWeight: '900' },
  hSub:   { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 2 },

  // Add Funds Section - Professional UI
  addFundsContainer: {
    marginBottom: 8,
  },
  addFundsHeader: {
    marginBottom: 16,
  },
  addFundsTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  addFundsMainTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  addFundsSubtitleMain: {
    fontSize: 13,
    marginLeft: 34,
  },
  paymentMethodsGrid: {
    gap: 12,
  },
  methodCard: {
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  methodCardGradient: {
    padding: 18,
  },
  methodCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  methodIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodCardName: {
    color: '#FFF',
    fontSize: 18,
    fontWeight: '800',
    flex: 1,
  },
  methodNumberBox: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 4,
  },
  methodNumberText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '700',
  },
  copyIconButton: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  payButtonContainer: {
    marginTop: 14,
    alignItems: 'flex-end',
  },
  payButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  payButtonText: {
    color: '#FFF',
    fontSize: 14,
    fontWeight: '800',
  },

  // Instructions Card
  instructionsCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    marginTop: 16,
  },
  instructionsIcon: {
    marginTop: 2,
  },
  instructionsTitle: {
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  instructionsText: {
    fontSize: 12,
    lineHeight: 18,
  },

  // Linked Methods
  cardGrad: {
    borderRadius: 20,
    padding: 18,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  defaultBadge: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  modalIcon: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
  },
  modalSubtitle: {
    fontSize: 14,
    marginTop: 2,
  },
  adminInfoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1.5,
    marginBottom: 16,
  },
  adminInfoTitle: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 4,
  },
  adminInfoNumber: {
    fontSize: 17,
    fontWeight: '800',
  },
  adminInfoSub: {
    fontSize: 11,
    marginTop: 2,
  },
  copyButtonModal: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  textInput: {
    borderRadius: 12,
    borderWidth: 1.5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontWeight: '600',
  },
  textArea: {
    minHeight: 80,
    paddingTop: 12,
  },
  uploadBox: {
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 160,
  },
  uploadIcon: {
    width: 60,
    height: 60,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  uploadText: {
    fontSize: 15,
    fontWeight: '700',
  },
  uploadHint: {
    fontSize: 12,
    marginTop: 4,
  },
  receiptPreview: {
    width: 200,
    height: 120,
    borderRadius: 12,
    resizeMode: 'cover',
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
  },
  submitBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '800',
  },

  // History Styles
  historyItem: {
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  viewReceiptBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    alignSelf: 'flex-start',
  },
});