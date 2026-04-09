import React, { useState } from 'react';
import { View, TouchableOpacity, Text, StyleSheet, Modal, TextInput, ScrollView, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { FeedbackService } from '../services/feedbackService';
import { useAuth } from '../contexts/AuthContext';

interface FeedbackButtonProps {
  screenName: string;
  position?: 'top-right' | 'bottom-right' | 'floating';
}

export const FeedbackButton: React.FC<FeedbackButtonProps> = ({ screenName, position = 'floating' }) => {
  const [showModal, setShowModal] = useState(false);
  const [feedbackType, setFeedbackType] = useState<'bug' | 'feature_request' | 'performance_issue' | 'general_feedback'>('general_feedback');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { user } = useAuth();

  const handleSubmit = async () => {
    if (!title.trim() || !description.trim()) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsSubmitting(true);
    try {
      await FeedbackService.submitFeedback({
        type: feedbackType,
        title,
        description,
        deviceInfo: {
          model: 'iPhone',
          osVersion: '17.0',
          appVersion: '1.0.0',
        },
        userEmail: user?.email || 'unknown@example.com',
        userId: user?.id.toString() || 'unknown',
        timestamp: Date.now(),
      });

      Alert.alert('Success', 'Thank you for your feedback!');
      setTitle('');
      setDescription('');
      setShowModal(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to submit feedback. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const positionStyles = {
    'top-right': styles.topRight,
    'bottom-right': styles.bottomRight,
    'floating': styles.floating,
  };

  return (
    <>
      <TouchableOpacity
        style={[styles.button, positionStyles[position]]}
        onPress={() => setShowModal(true)}
      >
        <MaterialCommunityIcons name="comment-question" size={24} color="white" />
      </TouchableOpacity>

      <Modal
        visible={showModal}
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <ScrollView style={styles.container}>
          <View style={styles.header}>
            <Text style={styles.title}>Send Feedback</Text>
            <TouchableOpacity onPress={() => setShowModal(false)}>
              <MaterialCommunityIcons name="close" size={24} color="black" />
            </TouchableOpacity>
          </View>

          <View style={styles.content}>
            <Text style={styles.label}>Feedback Type</Text>
            <View style={styles.typeButtons}>
              {(['bug', 'feature_request', 'performance_issue', 'general_feedback'] as const).map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[
                    styles.typeButton,
                    feedbackType === type && styles.typeButtonActive,
                  ]}
                  onPress={() => setFeedbackType(type)}
                >
                  <Text style={[
                    styles.typeButtonText,
                    feedbackType === type && styles.typeButtonTextActive,
                  ]}>
                    {type.replace(/_/g, ' ')}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.label}>Title</Text>
            <TextInput
              style={styles.input}
              placeholder="Brief summary of your feedback"
              value={title}
              onChangeText={setTitle}
              placeholderTextColor="#999"
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="Detailed description of your feedback"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={6}
              placeholderTextColor="#999"
            />

            <Text style={styles.hint}>Screen: {screenName}</Text>

            <TouchableOpacity
              style={[styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
              onPress={handleSubmit}
              disabled={isSubmitting}
            >
              <Text style={styles.submitButtonText}>
                {isSubmitting ? 'Submitting...' : 'Submit Feedback'}
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  topRight: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  bottomRight: {
    position: 'absolute',
    bottom: 16,
    right: 16,
  },
  floating: {
    position: 'absolute',
    bottom: 24,
    right: 24,
  },
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: 'white',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  content: {
    padding: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 16,
  },
  typeButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  typeButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#ddd',
    backgroundColor: 'white',
  },
  typeButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  typeButtonText: {
    fontSize: 12,
    color: '#333',
  },
  typeButtonTextActive: {
    color: 'white',
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: 'white',
  },
  descriptionInput: {
    textAlignVertical: 'top',
    minHeight: 120,
  },
  hint: {
    fontSize: 12,
    color: '#999',
    marginTop: 12,
  },
  submitButton: {
    backgroundColor: '#007AFF',
    paddingVertical: 12,
    borderRadius: 6,
    alignItems: 'center',
    marginTop: 24,
    marginBottom: 32,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
