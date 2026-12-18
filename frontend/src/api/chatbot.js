import api from './axios';

export const sendChatMessage = (message, conversationHistory = []) =>
  api.post('/chatbot/query', { message, conversationHistory });

export const getChatSuggestions = () =>
  api.get('/chatbot/suggestions');
