import React, { useState, useEffect } from 'react';
import { SafeAreaView, View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';

/*
 * Simple React Native exam application.
 *
 * This app connects to the backend API defined in ../backend/server.js.
 * It allows a user to log in with their roll number, load the exam questions,
 * navigate freely between questions, answer them, see which questions have been
 * answered, and submit the answers. A countdown timer ensures the exam ends
 * after the specified duration (default two hours). Results are shown once
 * submitted.
 */

// Adjust the base URL to point at your backend server. If testing on a
// physical device, you'll need to replace localhost with your computer's IP.
const BASE_URL = 'http://localhost:3000/api';

export default function App() {
  const [rollNumber, setRollNumber] = useState('');
  const [token, setToken] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentIndex, setCurrentIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(7200); // 2 hours in seconds
  const [result, setResult] = useState(null);

  // Countdown timer
  useEffect(() => {
    if (!token) return;
    if (timeLeft <= 0) {
      handleSubmit();
      return;
    }
    const interval = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [timeLeft, token]);

  // Format seconds into HH:MM:SS
  const formatTime = secs => {
    const hours = Math.floor(secs / 3600).toString().padStart(2, '0');
    const minutes = Math.floor((secs % 3600) / 60).toString().padStart(2, '0');
    const seconds = (secs % 60).toString().padStart(2, '0');
    return `${hours}:${minutes}:${seconds}`;
  };

  // Login handler
  const handleLogin = async () => {
    if (!rollNumber) {
      Alert.alert('Please enter your roll number');
      return;
    }
    try {
      const res = await fetch(`${BASE_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollNumber })
      });
      const data = await res.json();
      if (res.ok) {
        setToken(data.token);
        // Fetch questions
        const qRes = await fetch(`${BASE_URL}/questions`, {
          headers: { Authorization: data.token }
        });
        const qData = await qRes.json();
        setQuestions(qData.questions || []);
      } else {
        Alert.alert('Login failed', data.error || 'Unknown error');
      }
    } catch (err) {
      Alert.alert('Network error', err.message);
    }
  };

  // Answer selection handler
  const handleSelect = (questionId, option) => {
    setAnswers(prev => ({ ...prev, [questionId]: option }));
  };

  // Submit answers
  const handleSubmit = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${BASE_URL}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token
        },
        body: JSON.stringify({ answers })
      });
      const data = await res.json();
      if (res.ok) {
        setResult(data);
      } else {
        Alert.alert('Submission error', data.error || 'Unknown error');
      }
    } catch (err) {
      Alert.alert('Network error', err.message);
    }
  };

  // Render login screen
  if (!token) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Seerat‑un‑Nabi Quiz</Text>
        <Text style={styles.label}>Roll Number</Text>
        <TextInput
          style={styles.input}
          value={rollNumber}
          onChangeText={setRollNumber}
          placeholder="Enter your roll number"
        />
        <TouchableOpacity style={styles.button} onPress={handleLogin}>
          <Text style={styles.buttonText}>Start Exam</Text>
        </TouchableOpacity>
        <StatusBar style="light" />
      </SafeAreaView>
    );
  }

  // Render result screen
  if (result) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Exam Completed</Text>
        <Text style={styles.resultText}>Score: {result.score} / {result.total}</Text>
        <Text style={styles.resultText}>Submitted At: {new Date(result.submittedAt).toLocaleString()}</Text>
        <StatusBar style="light" />
      </SafeAreaView>
    );
  }

  // Render exam screen
  const currentQuestion = questions[currentIndex];
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.timerBar}>
        <Text style={styles.timerText}>Time Left: {formatTime(timeLeft)}</Text>
      </View>
      {/* Question navigation bar */}
      <ScrollView horizontal contentContainerStyle={styles.navContainer}>
        {questions.map((q, idx) => {
          const answered = Boolean(answers[q.id]);
          return (
            <TouchableOpacity
              key={q.id}
              style={[
                styles.navItem,
                idx === currentIndex && styles.navItemCurrent,
                answered && styles.navItemAnswered
              ]}
              onPress={() => setCurrentIndex(idx)}
            >
              <Text style={styles.navItemText}>{idx + 1}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <View style={styles.questionContainer}>
        {currentQuestion ? (
          <>
            <Text style={styles.questionText}>
              {currentIndex + 1}. {currentQuestion.question}
            </Text>
            {currentQuestion.options.map(option => (
              <TouchableOpacity
                key={option}
                style={[
                  styles.optionButton,
                  answers[currentQuestion.id] === option && styles.optionSelected
                ]}
                onPress={() => handleSelect(currentQuestion.id, option)}
              >
                <Text style={styles.optionText}>{option}</Text>
              </TouchableOpacity>
            ))}
          </>
        ) : (
          <Text>Loading...</Text>
        )}
      </View>
      <View style={styles.footer}>
        <TouchableOpacity
          style={styles.footerButton}
          disabled={currentIndex === 0}
          onPress={() => setCurrentIndex(idx => Math.max(idx - 1, 0))}
        >
          <Text style={styles.footerButtonText}>Previous</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.footerButton} onPress={handleSubmit}>
          <Text style={styles.footerButtonText}>Submit</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.footerButton}
          disabled={currentIndex === questions.length - 1}
          onPress={() => setCurrentIndex(idx => Math.min(idx + 1, questions.length - 1))}
        >
          <Text style={styles.footerButtonText}>Next</Text>
        </TouchableOpacity>
      </View>
      <StatusBar style="light" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1a202c',
    padding: 20
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 20,
    textAlign: 'center'
  },
  label: {
    color: '#a0aec0',
    marginBottom: 8
  },
  input: {
    backgroundColor: '#2d3748',
    color: '#fff',
    padding: 12,
    borderRadius: 8,
    marginBottom: 20
  },
  button: {
    backgroundColor: '#38b2ac',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center'
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16
  },
  timerBar: {
    alignItems: 'center',
    marginBottom: 10
  },
  timerText: {
    color: '#63b3ed',
    fontWeight: 'bold'
  },
  navContainer: {
    flexDirection: 'row',
    marginBottom: 10
  },
  navItem: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#4a5568',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8
  },
  navItemCurrent: {
    backgroundColor: '#4c51bf'
  },
  navItemAnswered: {
    borderColor: '#38a169',
    backgroundColor: '#2f855a'
  },
  navItemText: {
    color: '#fff',
    fontSize: 14
  },
  questionContainer: {
    flex: 1
  },
  questionText: {
    color: '#edf2f7',
    fontSize: 18,
    marginBottom: 20
  },
  optionButton: {
    backgroundColor: '#2d3748',
    padding: 12,
    borderRadius: 8,
    marginBottom: 10
  },
  optionSelected: {
    backgroundColor: '#38a169'
  },
  optionText: {
    color: '#f7fafc'
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10
  },
  footerButton: {
    flex: 1,
    backgroundColor: '#4c51bf',
    padding: 12,
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center'
  },
  footerButtonText: {
    color: '#fff',
    fontWeight: 'bold'
  },
  resultText: {
    color: '#f6e05e',
    fontSize: 20,
    marginVertical: 10,
    textAlign: 'center'
  }
});