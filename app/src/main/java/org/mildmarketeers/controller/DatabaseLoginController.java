package org.mildmarketeers.controller;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.sql.Connection;
import java.sql.SQLException;
import java.util.Map;
import java.util.UUID;
import org.example.database.DatabaseConnection;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/** Selects an existing business database for this browser session. */
@RestController
@RequestMapping("/api/database/connection")
public class DatabaseLoginController {

	public static final String SESSION_KEY =
			DatabaseLoginController.class.getName();

	public static final class LoginRequest {
		public String host;
		public int port = 5432;
		public String database;
		public String username;
		public String password;
	}

	/** Server-only credentials: never return this object in an API response. */
	public static final class Selection {
		private final String id = UUID.randomUUID().toString();
		private final String host, database, username, password;
		private final int port;

		Selection(LoginRequest input) {
			host = clean(input.host);
			database = clean(input.database);
			username = clean(input.username);
			password = input.password;
			port = input.port;
		}

		public String id() {
			return id;
		}

		public Connection open() throws SQLException {
			return DatabaseConnection.open(
					host, port, database, username, password);
		}

		Map<String, Object> info() {
			return Map.of(
					"connected", true,
					"connectionId", id,
					"host", host,
					"port", port,
					"database", database,
					"username", username);
		}

		private static String clean(String value) {
			return value == null ? "" : value.trim();
		}
	}

	public static Selection selected(HttpSession session) {
		if (session == null) {
			return null;
		}

		try {
			return (Selection) session.getAttribute(SESSION_KEY);
		} catch (IllegalStateException expired) {
			return null;
		}
	}

	@GetMapping
	public Map<String, Object> status(HttpServletRequest request) {
		Selection selection = selected(request.getSession(false));
		return selection == null
				? Map.of("connected", false)
				: selection.info();
	}

	@PostMapping(headers = "X-MM-Login=1")
	public ResponseEntity<?> login(
			@RequestBody LoginRequest input,
			HttpServletRequest request) {

		HttpSession session = request.getSession(true);

		synchronized (session) {
			if (!matches(request, selected(session))) {
				return changed();
			}

			Selection candidate = new Selection(input);

			try (Connection connection = candidate.open()) {
				verifySchema(connection);
			} catch (IllegalArgumentException exception) {
				return error(400, exception.getMessage());
			} catch (SQLException exception) {
				String state = exception.getSQLState();

				if (state != null && state.startsWith("28")) {
					return error(401,
							"Database login failed. Check the username and password.");
				}

				if (state != null
						&& (state.startsWith("42") || state.startsWith("3D"))) {
					return error(400,
							"Check the database name, installed application schema, "
							+ "and database permissions.");
				}

				return error(503,
						"Could not connect. Check that PostgreSQL is running "
						+ "and the host and port are correct.");
			}

			// Change the selection only after all connection checks succeed.
			request.changeSessionId();
			session.setMaxInactiveInterval(30 * 60);
			session.setAttribute(SESSION_KEY, candidate);

			return ResponseEntity.ok(candidate.info());
		}
	}

	@DeleteMapping(headers = "X-MM-Login=1")
	public ResponseEntity<?> logout(HttpServletRequest request) {
		HttpSession session = request.getSession(false);

		if (session != null) {
			synchronized (session) {
				if (!matches(request, selected(session))) {
					return changed();
				}

				session.invalidate();
			}
		}

		return ResponseEntity.ok(Map.of("connected", false));
	}

	private static boolean matches(
			HttpServletRequest request,
			Selection selection) {

		String supplied = request.getHeader("X-MM-Connection");

		return selection == null
				? supplied == null || supplied.isEmpty()
				: selection.id().equals(supplied);
	}

	private static ResponseEntity<?> changed() {
		return ResponseEntity.status(409).body(Map.of(
				"message",
				"The database connection changed in another tab. Reload this page."));
	}

	private static ResponseEntity<?> error(int status, String message) {
		return ResponseEntity.status(status).body(Map.of("message", message));
	}

	private static void verifySchema(Connection connection) throws SQLException {
		connection.setReadOnly(true);

		try (var statement = connection.createStatement()) {
			statement.setQueryTimeout(5);

			for (String table : new String[] {
					"Product", "Sale", "Material", "Tag", "TagFor",
					"ProductHistory", "SaleHistory",
					"MaterialHistory", "TagHistory"
			}) {
				try (var ignored = statement.executeQuery(
						"SELECT * FROM ONLY public.\"" + table + "\" WHERE FALSE")) {
					// Check table access without changing business records.
				}
			}
		}
	}
}