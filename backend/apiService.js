import api from './axiosConfig';

export const sendChatMessage = async (message) => {
  try {
    const response = await api.post('/manage/chatbot/demande', {
      message: message
    });
    
    return {
      success: true,
      data: response.data
    };
  } catch (error) {
    return {
      success: false,
      error: error.response?.data || {
        message: error.message,
        code: error.code
      }
    };
  }
};