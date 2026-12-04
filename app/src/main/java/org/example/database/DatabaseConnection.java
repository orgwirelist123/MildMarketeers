package org.example.database;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Properties;

/** Opens PostgreSQL connections for the current request or environment. */
public final class DatabaseConnection {

	@FunctionalInterface
	public interface ConnectionSource {
		Connection open() throws SQLException;
	}

	private static final ThreadLocal<ConnectionSource> REQUEST_SOURCE =
			new ThreadLocal<>();

	private DatabaseConnection() {}

	/** Selects the connection source for the current request thread. */
	public static void bind(ConnectionSource source) {
		REQUEST_SOURCE.set(source);
	}

	/** Removes the connection source when the request finishes. */
	public static void clear() {
		REQUEST_SOURCE.remove();
	}

	/** Opens a connection that the caller must close. */
	public static Connection open() throws SQLException {
		ConnectionSource source = REQUEST_SOURCE.get();

		if (source != null) {
			return source.open();
		}

		String url = requireEnvironmentVariable("MM_DB_URL");
		String user = requireEnvironmentVariable("MM_DB_USER");
		String password = requireEnvironmentVariable("MM_DB_PASSWORD");

		return connect(url, user, password);
	}

	/** Opens a connection using details entered in the application. */
	public static Connection open(
			String host,
			int port,
			String database,
			String username,
			String password) throws SQLException {

		String checkedHost = requireText(host, "Host");
		String checkedDatabase = requireText(database, "Database name");
		String checkedUsername = requireText(username, "Username");

		if (!checkedHost.matches("[A-Za-z0-9.-]+")) {
			throw new IllegalArgumentException(
					"Enter a hostname or IPv4 address, such as localhost.");
		}

		if (port < 1 || port > 65535) {
			throw new IllegalArgumentException(
					"Port must be between 1 and 65535.");
		}

		if (!checkedDatabase.matches("[A-Za-z0-9_][A-Za-z0-9_.-]{0,62}")) {
			throw new IllegalArgumentException(
					"Database name must contain 1–63 letters, numbers, "
					+ "underscores, periods, or hyphens, and must start "
					+ "with a letter, number, or underscore.");
		}

		if (password == null || password.isEmpty()) {
			throw new IllegalArgumentException("Enter the database password.");
		}

		String url = "jdbc:postgresql://"
				+ checkedHost + ":" + port + "/" + checkedDatabase;

		return connect(url, checkedUsername, password);
	}

	private static Connection connect(
			String url,
			String username,
			String password) throws SQLException {

		Properties properties = new Properties();
		properties.setProperty("user", username);
		properties.setProperty("password", password);
		properties.setProperty("connectTimeout", "5");

		return DriverManager.getConnection(url, properties);
	}

	private static String requireText(String value, String label) {
		if (value == null || value.isBlank()) {
			throw new IllegalArgumentException(label + " is required.");
		}

		return value.trim();
	}

	private static String requireEnvironmentVariable(String name) {
		String value = System.getenv(name);

		if (value == null || value.isBlank()) {
			throw new IllegalStateException(
					"Missing required environment variable: " + name);
		}

		return value;
	}
}