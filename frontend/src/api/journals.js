import api from "../lib/api";

export const fetchJournals = async (params = {}) => {
  const response = await api.get("/journals", { params });
  return response.data;
};

export const createJournal = async (data) => {
  const response = await api.post("/journals", data);
  return response.data;
};
