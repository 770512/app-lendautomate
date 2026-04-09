import React, { useState } from "react";
import {
  View,
  Text,
  Modal,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Linking,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  getHelpForScreen,
  searchHelp,
  getRelatedTopics,
  HelpTopic,
  HelpContext,
} from "../services/helpService";

interface HelpModalProps {
  visible: boolean;
  screenName: string;
  onClose: () => void;
}

export const HelpModal: React.FC<HelpModalProps> = ({
  visible,
  screenName,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTopic, setSelectedTopic] = useState<HelpTopic | null>(null);
  const [relatedTopics, setRelatedTopics] = useState<HelpTopic[]>([]);

  const helpContext = getHelpForScreen(screenName);
  const searchResults = searchQuery ? searchHelp(searchQuery) : [];

  const handleTopicSelect = (topic: HelpTopic) => {
    setSelectedTopic(topic);
    setRelatedTopics(getRelatedTopics(topic.id));
  };

  const handleVideoPress = (url?: string) => {
    if (url) {
      Linking.openURL(url);
    }
  };

  if (!visible) {
    return null;
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="formSheet"
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>
            {selectedTopic ? selectedTopic.title : "Help & Support"}
          </Text>
          <TouchableOpacity onPress={onClose}>
            <MaterialCommunityIcons name="close" size={24} color="#000" />
          </TouchableOpacity>
        </View>

        {/* Search Bar */}
        {!selectedTopic && (
          <View style={styles.searchContainer}>
            <MaterialCommunityIcons
              name="magnify"
              size={20}
              color="#999"
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              placeholder="Search help topics..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholderTextColor="#999"
            />
            {searchQuery && (
              <TouchableOpacity onPress={() => setSearchQuery("")}>
                <MaterialCommunityIcons name="close" size={20} color="#999" />
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* Content */}
        <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
          {selectedTopic ? (
            // Topic Detail View
            <View>
              {/* Description */}
              <Text style={styles.description}>{selectedTopic.description}</Text>

              {/* Video */}
              {selectedTopic.videoUrl && (
                <TouchableOpacity
                  style={styles.videoButton}
                  onPress={() => handleVideoPress(selectedTopic.videoUrl)}
                >
                  <MaterialCommunityIcons
                    name="play-circle"
                    size={20}
                    color="#fff"
                  />
                  <Text style={styles.videoButtonText}>Watch Tutorial</Text>
                </TouchableOpacity>
              )}

              {/* Steps */}
              <Text style={styles.stepsTitle}>Steps:</Text>
              {selectedTopic.steps.map((step, index) => (
                <View key={index} style={styles.stepContainer}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.stepText}>{step}</Text>
                </View>
              ))}

              {/* Related Topics */}
              {relatedTopics.length > 0 && (
                <View style={styles.relatedContainer}>
                  <Text style={styles.relatedTitle}>Related Topics</Text>
                  {relatedTopics.map((topic) => (
                    <TouchableOpacity
                      key={topic.id}
                      style={styles.relatedTopic}
                      onPress={() => handleTopicSelect(topic)}
                    >
                      <Text style={styles.relatedTopicText}>{topic.title}</Text>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={20}
                        color="#007AFF"
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {/* Back Button */}
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => {
                  setSelectedTopic(null);
                  setRelatedTopics([]);
                }}
              >
                <MaterialCommunityIcons
                  name="chevron-left"
                  size={20}
                  color="#007AFF"
                />
                <Text style={styles.backButtonText}>Back to Help</Text>
              </TouchableOpacity>
            </View>
          ) : searchQuery && searchResults.length === 0 ? (
            // No Results
            <View style={styles.emptyState}>
              <MaterialCommunityIcons
                name="help-circle-outline"
                size={48}
                color="#ccc"
              />
              <Text style={styles.emptyStateText}>No help topics found</Text>
              <Text style={styles.emptyStateSubtext}>
                Try searching with different keywords
              </Text>
            </View>
          ) : (
            // Topics List
            <View>
              {/* Screen-Specific Topics */}
              {helpContext && !searchQuery && (
                <View>
                  <Text style={styles.sectionTitle}>
                    {helpContext.screenName} Help
                  </Text>
                  {helpContext.topics.map((topic) => (
                    <TouchableOpacity
                      key={topic.id}
                      style={styles.topicCard}
                      onPress={() => handleTopicSelect(topic)}
                    >
                      <View style={styles.topicCardContent}>
                        <Text style={styles.topicTitle}>{topic.title}</Text>
                        <Text style={styles.topicDescription} numberOfLines={2}>
                          {topic.description}
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={24}
                        color="#007AFF"
                      />
                    </TouchableOpacity>
                  ))}

                  {/* FAQs */}
                  {helpContext.faqs.length > 0 && (
                    <View style={styles.faqContainer}>
                      <Text style={styles.sectionTitle}>
                        Frequently Asked Questions
                      </Text>
                      {helpContext.faqs.map((faq, index) => (
                        <View key={index} style={styles.faqItem}>
                          <Text style={styles.faqQuestion}>{faq.question}</Text>
                          <Text style={styles.faqAnswer}>{faq.answer}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {/* Search Results */}
              {searchQuery && searchResults.length > 0 && (
                <View>
                  <Text style={styles.sectionTitle}>Search Results</Text>
                  {searchResults.map((topic) => (
                    <TouchableOpacity
                      key={topic.id}
                      style={styles.topicCard}
                      onPress={() => handleTopicSelect(topic)}
                    >
                      <View style={styles.topicCardContent}>
                        <Text style={styles.topicTitle}>{topic.title}</Text>
                        <Text style={styles.topicDescription} numberOfLines={2}>
                          {topic.description}
                        </Text>
                      </View>
                      <MaterialCommunityIcons
                        name="chevron-right"
                        size={24}
                        color="#007AFF"
                      />
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#fff",
    borderBottomWidth: 1,
    borderBottomColor: "#e0e0e0",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#000",
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: "#000",
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000",
    marginVertical: 12,
  },
  topicCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  topicCardContent: {
    flex: 1,
    marginRight: 12,
  },
  topicTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000",
    marginBottom: 4,
  },
  topicDescription: {
    fontSize: 12,
    color: "#666",
  },
  description: {
    fontSize: 14,
    color: "#333",
    lineHeight: 20,
    marginBottom: 16,
  },
  videoButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#007AFF",
    borderRadius: 8,
    paddingVertical: 12,
    marginBottom: 16,
  },
  videoButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#fff",
    marginLeft: 8,
  },
  stepsTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000",
    marginBottom: 12,
  },
  stepContainer: {
    flexDirection: "row",
    marginBottom: 12,
  },
  stepNumber: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#007AFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  stepNumberText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#fff",
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    color: "#333",
    lineHeight: 20,
  },
  relatedContainer: {
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#e0e0e0",
  },
  relatedTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#000",
    marginBottom: 12,
  },
  relatedTopic: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f0",
  },
  relatedTopicText: {
    fontSize: 14,
    color: "#007AFF",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
    paddingVertical: 12,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#007AFF",
    marginLeft: 4,
  },
  faqContainer: {
    marginTop: 20,
  },
  faqItem: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  faqQuestion: {
    fontSize: 13,
    fontWeight: "600",
    color: "#000",
    marginBottom: 6,
  },
  faqAnswer: {
    fontSize: 12,
    color: "#666",
    lineHeight: 18,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#999",
    marginTop: 12,
  },
  emptyStateSubtext: {
    fontSize: 12,
    color: "#ccc",
    marginTop: 4,
  },
});
