import api from "./api";

const endpoint = "/execution-psychology";

const executionPsychologyService = {
  async list() {
    const response = await api.get(endpoint);
    return response.data.data;
  },

  async trades(symbol, signal) {
    const response = await api.get(`${endpoint}/trades`, { params: { symbol }, signal });
    return response.data.data;
  },

  async addReason(status, label) {
    const response = await api.post(`${endpoint}/reasons`, { status, label });
    return response.data.data;
  },

  async save(id, fields, screenshot) {
    const form = new FormData();
    for (const [name, value] of Object.entries(fields)) {
      form.append(name, value);
    }
    if (screenshot) form.append("screenshot", screenshot);
    const response = id
      ? await api.put(`${endpoint}/${id}`, form)
      : await api.post(endpoint, form);
    return response.data.data;
  },

  async screenshot(id, signal) {
    const response = await api.get(`${endpoint}/${id}/screenshot`, { responseType: "blob", signal });
    return response.data;
  },

  async remove(id) {
    await api.delete(`${endpoint}/${id}`);
  }
};

export default executionPsychologyService;
